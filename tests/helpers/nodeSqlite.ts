import { DatabaseSync } from 'node:sqlite';
import type { BindValue, Db } from '@/db/types';

/** `Db` backed by Node's built-in SQLite, so the real migrations and services run in tests. */
export function openTestDb(file = ':memory:'): Db & { close(): void } {
  const raw = new DatabaseSync(file);
  raw.exec('PRAGMA foreign_keys = ON;');
  let depth = 0;
  return {
    close: () => raw.close(),
    execAsync: async (sql) => void raw.exec(sql),
    runAsync: async (sql, params: BindValue[] = []) => {
      const r = raw.prepare(sql).run(...params);
      return { lastInsertRowId: Number(r.lastInsertRowid), changes: Number(r.changes) };
    },
    getAllAsync: async <T,>(sql: string, params: BindValue[] = []) => raw.prepare(sql).all(...params) as T[],
    getFirstAsync: async <T,>(sql: string, params: BindValue[] = []) => (raw.prepare(sql).get(...params) as T | undefined) ?? null,
    withTransactionAsync: async (task) => {
      if (depth > 0) return task();
      depth++;
      raw.exec('BEGIN');
      try {
        await task();
        raw.exec('COMMIT');
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      } finally {
        depth--;
      }
    },
  };
}
