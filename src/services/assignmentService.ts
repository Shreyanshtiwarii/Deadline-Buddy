import type { Db, BindValue } from '@/db/types';
import { AssignmentRow, SubtaskRow, toAssignment, toSubtask } from '@/db/rows';
import type { Assignment, AssignmentCounts, AssignmentDraft, AssignmentQuery, Subtask } from '@/types';
import { ValidationError, applyDraft, buildAssignment, validateDraft, withCompleted, withSubtaskToggled } from '@/domain/assignmentRules';

const SELECT = `SELECT a.* FROM assignments a JOIN subjects s ON s.id = a.subject_id`;
const CHUNK = 400; // stay well under SQLite's bound-variable limit

const ORDER_BY: Record<NonNullable<AssignmentQuery['sort']>, string> = {
  // Pending first (soonest first), finished ones last (most recent first).
  deadline: `a.completed ASC,
    CASE WHEN a.completed = 0 THEN a.deadline END ASC,
    CASE WHEN a.completed = 1 THEN a.deadline END DESC, a.id ASC`,
  priority: `CASE a.priority WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END ASC, a.deadline ASC, a.id ASC`,
  subject: `s.code COLLATE NOCASE ASC, a.deadline ASC, a.id ASC`,
};

/** Escapes LIKE wildcards so searching for "50%" or "a_b" is literal. */
export const escapeLike = (term: string) => term.replace(/[\\%_]/g, (c) => `\\${c}`);

export class AssignmentService {
  constructor(private readonly db: Db) {}

  // ---------------------------------------------------------------- create

  /**
   * Creates an assignment from the Add form. Pass `full` to insert a complete record
   * (seeding / imports); `draft` fields are still validated.
   */
  async create(draft: AssignmentDraft, opts: { id?: string; now?: number } = {}): Promise<Assignment> {
    return this.insert(buildAssignment(draft, opts), draft);
  }

  /** Inserts a fully-formed assignment (used by the seed and by the store's optimistic path). */
  async insert(a: Assignment, draft?: AssignmentDraft): Promise<Assignment> {
    const issues = validateDraft(draft ?? { title: a.title, subjectId: a.subjectId, description: a.description, priority: a.priority, dueAt: a.dueAt, reminder: a.reminder });
    if (issues.length) throw new ValidationError(issues);
    const now = Date.now();
    await this.db.withTransactionAsync(async () => {
      await this.db.runAsync(
        `INSERT INTO assignments (id, title, subject_id, summary, description, deadline, priority,
           reminder_days, reminder_hour, reminder_minute, reminder_enabled, reminder_mode,
           completed, completed_at, assigned_at, progress, estimated_hours, instructor, section,
           portal, icon, detail_icon, created_at, updated_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [
          a.id, a.title.trim(), a.subjectId, a.summary, a.description, a.dueAt, a.priority,
          a.reminder.startDaysBefore, a.reminder.hour, a.reminder.minute, a.reminder.enabled ? 1 : 0, a.reminder.mode,
          a.completed ? 1 : 0, a.completedAt ?? null, a.assignedAt, a.progress, a.estimatedHours, a.instructor, a.section ?? null,
          a.portal, a.icon, a.detailIcon, now, now,
        ],
      );
      await this.replaceSubtasks(a.id, a.subtasks);
    });
    return (await this.getById(a.id)) as Assignment;
  }

  // ---------------------------------------------------------------- read

  async getById(id: string): Promise<Assignment | null> {
    const row = await this.db.getFirstAsync<AssignmentRow>('SELECT * FROM assignments WHERE id = ?', [id]);
    if (!row) return null;
    return (await this.hydrate([row]))[0];
  }

  /** Everything, soonest deadline first. Used to warm the in-memory cache at launch. */
  async listAll(): Promise<Assignment[]> {
    return this.list({ filter: 'all', sort: 'deadline' });
  }

  /** Filter + search + sort in SQL. */
  async list(query: AssignmentQuery = {}): Promise<Assignment[]> {
    const { sql, params } = buildListSql(query);
    const rows = await this.db.getAllAsync<AssignmentRow>(sql, params);
    return this.hydrate(rows);
  }

  async counts(now = Date.now()): Promise<AssignmentCounts> {
    const r = await this.db.getFirstAsync<{ total: number; pending: number; completed: number; overdue: number }>(
      `SELECT COUNT(*) AS total,
              COALESCE(SUM(completed = 0), 0) AS pending,
              COALESCE(SUM(completed = 1), 0) AS completed,
              COALESCE(SUM(completed = 0 AND deadline < ?), 0) AS overdue
       FROM assignments`,
      [now],
    );
    return { all: r?.total ?? 0, pending: r?.pending ?? 0, completed: r?.completed ?? 0, overdue: r?.overdue ?? 0 };
  }

  /** Calendar: everything due in [from, to). */
  async listDueBetween(from: number, to: number): Promise<Assignment[]> {
    const rows = await this.db.getAllAsync<AssignmentRow>(
      'SELECT * FROM assignments WHERE deadline >= ? AND deadline < ? ORDER BY deadline ASC, id ASC',
      [from, to],
    );
    return this.hydrate(rows);
  }

  /** Calendar "Coming up next": the first pending assignment due at or after `from`. */
  async nextDueAfter(from: number): Promise<Assignment | null> {
    const row = await this.db.getFirstAsync<AssignmentRow>(
      'SELECT * FROM assignments WHERE completed = 0 AND deadline >= ? ORDER BY deadline ASC, id ASC LIMIT 1',
      [from],
    );
    return row ? (await this.hydrate([row]))[0] : null;
  }

  // ---------------------------------------------------------------- update

  async update(id: string, draft: AssignmentDraft): Promise<Assignment | null> {
    const issues = validateDraft(draft);
    if (issues.length) throw new ValidationError(issues);
    const current = await this.getById(id);
    if (!current) return null;
    return this.save(applyDraft(current, draft));
  }

  async setCompleted(id: string, completed: boolean, now = Date.now()): Promise<Assignment | null> {
    const current = await this.getById(id);
    if (!current) return null;
    return this.save(withCompleted(current, completed, now));
  }

  async toggleSubtask(id: string, subtaskId: string): Promise<Assignment | null> {
    const current = await this.getById(id);
    if (!current) return null;
    return this.save(withSubtaskToggled(current, subtaskId));
  }

  // ---------------------------------------------------------------- delete

  /** Returns true if a row was deleted. Subtasks go with it (ON DELETE CASCADE). */
  async remove(id: string): Promise<boolean> {
    const r = await this.db.runAsync('DELETE FROM assignments WHERE id = ?', [id]);
    return r.changes > 0;
  }

  /** Settings > Clear All Completed Tasks. Returns how many were removed. */
  async removeCompleted(): Promise<number> {
    const r = await this.db.runAsync('DELETE FROM assignments WHERE completed = 1');
    return r.changes;
  }

  // ---------------------------------------------------------------- internals

  /** Writes every editable column back and replaces the subtask list, atomically. */
  private async save(a: Assignment): Promise<Assignment> {
    await this.db.withTransactionAsync(async () => {
      await this.db.runAsync(
        `UPDATE assignments SET title=?, subject_id=?, summary=?, description=?, deadline=?, priority=?,
           reminder_days=?, reminder_hour=?, reminder_minute=?, reminder_enabled=?, reminder_mode=?,
           completed=?, completed_at=?, progress=?, estimated_hours=?, instructor=?, section=?, portal=?,
           icon=?, detail_icon=?, updated_at=? WHERE id=?`,
        [
          a.title.trim(), a.subjectId, a.summary, a.description, a.dueAt, a.priority,
          a.reminder.startDaysBefore, a.reminder.hour, a.reminder.minute, a.reminder.enabled ? 1 : 0, a.reminder.mode,
          a.completed ? 1 : 0, a.completedAt ?? null, a.progress, a.estimatedHours, a.instructor, a.section ?? null, a.portal,
          a.icon, a.detailIcon, Date.now(), a.id,
        ],
      );
      await this.replaceSubtasks(a.id, a.subtasks);
    });
    return (await this.getById(a.id)) as Assignment;
  }

  private async replaceSubtasks(assignmentId: string, subtasks: Subtask[]): Promise<void> {
    await this.db.runAsync('DELETE FROM subtasks WHERE assignment_id = ?', [assignmentId]);
    for (let i = 0; i < subtasks.length; i++) {
      const s = subtasks[i];
      await this.db.runAsync('INSERT INTO subtasks (id, assignment_id, title, done, position) VALUES (?,?,?,?,?)', [s.id, assignmentId, s.title, s.done ? 1 : 0, i]);
    }
  }

  /** Attaches subtasks to rows with a handful of IN (...) queries instead of one per row. */
  private async hydrate(rows: AssignmentRow[]): Promise<Assignment[]> {
    if (rows.length === 0) return [];
    const byAssignment = new Map<string, Subtask[]>();
    for (let i = 0; i < rows.length; i += CHUNK) {
      const ids = rows.slice(i, i + CHUNK).map((r) => r.id);
      const subs = await this.db.getAllAsync<SubtaskRow>(
        `SELECT * FROM subtasks WHERE assignment_id IN (${ids.map(() => '?').join(',')}) ORDER BY assignment_id, position`,
        ids,
      );
      for (const s of subs) {
        const list = byAssignment.get(s.assignment_id) ?? [];
        list.push(toSubtask(s));
        byAssignment.set(s.assignment_id, list);
      }
    }
    return rows.map((r) => toAssignment(r, byAssignment.get(r.id) ?? []));
  }
}

/** Exported for tests: builds the parameterised SELECT for a query. */
export function buildListSql(q: AssignmentQuery): { sql: string; params: BindValue[] } {
  const now = q.now ?? Date.now();
  const params: BindValue[] = [];
  const where: string[] = [];

  let filterSql = '';
  if (q.filter === 'pending') filterSql = 'a.completed = 0';
  else if (q.filter === 'completed') filterSql = 'a.completed = 1';
  else if (q.filter === 'overdue') {
    filterSql = 'a.completed = 0 AND a.deadline < ?';
    params.push(now);
  }
  if (filterSql) {
    if (q.includeIds?.length) {
      where.push(`((${filterSql}) OR a.id IN (${q.includeIds.map(() => '?').join(',')}))`);
      params.push(...q.includeIds);
    } else {
      where.push(filterSql);
    }
  }

  const words = (q.search ?? '').trim().split(/\s+/).filter(Boolean);
  for (const w of words) {
    const like = `%${escapeLike(w)}%`;
    where.push(`(a.title LIKE ? ESCAPE '\\' OR a.summary LIKE ? ESCAPE '\\' OR s.code LIKE ? ESCAPE '\\' OR s.name LIKE ? ESCAPE '\\')`);
    params.push(like, like, like, like);
  }

  let sql = SELECT;
  if (where.length) sql += ` WHERE ${where.join(' AND ')}`;
  sql += ` ORDER BY ${ORDER_BY[q.sort ?? 'deadline']}`;
  if (q.limit && q.limit > 0) sql += ` LIMIT ${Math.floor(q.limit)}`;
  return { sql, params };
}
