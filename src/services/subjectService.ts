import type { Db } from '@/db/types';
import { SubjectRow, toSubject } from '@/db/rows';
import type { Subject } from '@/types';
import { ValidationError } from '@/domain/assignmentRules';

export class SubjectService {
  constructor(private readonly db: Db) {}

  async list(): Promise<Subject[]> {
    const rows = await this.db.getAllAsync<SubjectRow>('SELECT * FROM subjects ORDER BY created_at ASC, rowid ASC');
    return rows.map(toSubject);
  }

  async getById(id: string): Promise<Subject | null> {
    const row = await this.db.getFirstAsync<SubjectRow>('SELECT * FROM subjects WHERE id = ?', [id]);
    return row ? toSubject(row) : null;
  }

  /** Idempotent: a subject with the same code (case-insensitive) is returned instead of duplicated. */
  async create(subject: Subject): Promise<Subject> {
    if (!subject.code.trim()) throw new ValidationError(['Course code is required.']);
    const existing = await this.db.getFirstAsync<SubjectRow>('SELECT * FROM subjects WHERE code = ? COLLATE NOCASE', [subject.code.trim()]);
    if (existing) return toSubject(existing);
    await this.db.runAsync('INSERT INTO subjects (id, code, name, tone, created_at) VALUES (?,?,?,?,?)', [
      subject.id,
      subject.code.trim(),
      subject.name.trim(),
      subject.tone,
      Date.now(),
    ]);
    return (await this.getById(subject.id)) as Subject;
  }

  /** Refuses to delete a subject that assignments still use (FOREIGN KEY ... RESTRICT). */
  async remove(id: string): Promise<boolean> {
    const r = await this.db.runAsync('DELETE FROM subjects WHERE id = ?', [id]);
    return r.changes > 0;
  }
}
