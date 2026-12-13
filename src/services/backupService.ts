import type { Db } from '@/db/types';
import type { AssignmentRow, SubjectRow, SubtaskRow } from '@/db/rows';
import { LATEST_SCHEMA_VERSION } from '@/db/migrations';
import { BackupData, BackupError, BackupFile, ValidationResult, buildBackup, validateBackupText } from '@/backup/format';
import { PREFERENCE_KEYS } from './settingsService';

export interface RestoreSummary {
  subjects: number;
  assignments: number;
  subtasks: number;
  /** How many records the restore replaced. */
  replaced: { assignments: number; subjects: number };
}

const placeholders = (n: number) => Array.from({ length: n }, () => '?').join(',');

/**
 * JSON backup and restore of the SQLite data.
 *
 * - `createBackup` reads everything in one transaction, so the file is a consistent snapshot.
 * - `restore` REPLACES the user's data inside one transaction: either the whole backup is applied or the
 *   database is left exactly as it was (any error rolls everything back). It also runs
 *   `PRAGMA foreign_key_check` before committing.
 */
export class BackupService {
  constructor(private readonly db: Db) {}

  async createBackup(appVersion: string, now = Date.now()): Promise<BackupFile> {
    let data!: BackupData;
    let schemaVersion = LATEST_SCHEMA_VERSION;
    await this.db.withTransactionAsync(async () => {
      schemaVersion = (await this.db.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? LATEST_SCHEMA_VERSION;
      data = {
        subjects: await this.db.getAllAsync<SubjectRow>('SELECT id, code, name, tone, created_at FROM subjects ORDER BY created_at ASC, rowid ASC'),
        assignments: await this.db.getAllAsync<AssignmentRow>(
          `SELECT id, title, subject_id, summary, description, deadline, priority, reminder_days, reminder_hour, reminder_minute,
                  reminder_enabled, reminder_mode, completed, completed_at, assigned_at, progress, estimated_hours, instructor,
                  section, portal, icon, detail_icon, created_at, updated_at
           FROM assignments ORDER BY created_at ASC, rowid ASC`,
        ),
        subtasks: await this.db.getAllAsync<SubtaskRow>('SELECT id, assignment_id, title, done, position FROM subtasks ORDER BY assignment_id ASC, position ASC, rowid ASC'),
        settings: await this.db.getAllAsync<{ key: string; value: string }>(
          `SELECT key, value FROM settings WHERE key IN (${placeholders(PREFERENCE_KEYS.length)}) ORDER BY key ASC`,
          [...PREFERENCE_KEYS],
        ),
      };
    });
    return buildBackup(data, { appVersion, schemaVersion, now });
  }

  /** Parses and validates backup text without touching the database. */
  validate(text: string): ValidationResult {
    return validateBackupText(text, LATEST_SCHEMA_VERSION, PREFERENCE_KEYS);
  }

  /** Replaces all data with the contents of an already validated backup. Atomic. */
  async restore(backup: BackupFile): Promise<RestoreSummary> {
    const { subjects, assignments, subtasks, settings } = backup.data;
    let replaced = { assignments: 0, subjects: 0 };
    try {
      await this.db.withTransactionAsync(async () => {
        replaced = {
          assignments: (await this.db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM assignments'))?.n ?? 0,
          subjects: (await this.db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM subjects'))?.n ?? 0,
        };
        // Children first (assignments -> subjects is ON DELETE RESTRICT). Subtasks also cascade.
        await this.db.runAsync('DELETE FROM subtasks');
        await this.db.runAsync('DELETE FROM assignments');
        await this.db.runAsync('DELETE FROM subjects');
        await this.db.runAsync(`DELETE FROM settings WHERE key IN (${placeholders(PREFERENCE_KEYS.length)})`, [...PREFERENCE_KEYS]);

        for (const s of subjects) {
          await this.db.runAsync('INSERT INTO subjects (id, code, name, tone, created_at) VALUES (?,?,?,?,?)', [s.id, s.code, s.name, s.tone, s.created_at]);
        }
        for (const a of assignments) {
          await this.db.runAsync(
            `INSERT INTO assignments (id, title, subject_id, summary, description, deadline, priority,
               reminder_days, reminder_hour, reminder_minute, reminder_enabled, reminder_mode,
               completed, completed_at, assigned_at, progress, estimated_hours, instructor, section,
               portal, icon, detail_icon, created_at, updated_at)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
            [
              a.id, a.title, a.subject_id, a.summary, a.description, a.deadline, a.priority,
              a.reminder_days, a.reminder_hour, a.reminder_minute, a.reminder_enabled, a.reminder_mode,
              a.completed, a.completed_at, a.assigned_at, a.progress, a.estimated_hours, a.instructor, a.section,
              a.portal, a.icon, a.detail_icon, a.created_at, a.updated_at,
            ],
          );
        }
        for (const t of subtasks) {
          await this.db.runAsync('INSERT INTO subtasks (id, assignment_id, title, done, position) VALUES (?,?,?,?,?)', [t.id, t.assignment_id, t.title, t.done, t.position]);
        }
        for (const s of settings) {
          await this.db.runAsync('INSERT INTO settings (key, value) VALUES (?, ?)', [s.key, s.value]);
        }

        const broken = await this.db.getAllAsync<{ table: string }>('PRAGMA foreign_key_check');
        if (broken.length) throw new Error(`Foreign key check failed for ${broken.length} row(s).`);
      });
    } catch (e) {
      throw new BackupError('restore_failed', 'Restoring failed, so nothing was changed. Your existing data is untouched.', [e instanceof Error ? e.message : String(e)]);
    }
    return { subjects: subjects.length, assignments: assignments.length, subtasks: subtasks.length, replaced };
  }
}
