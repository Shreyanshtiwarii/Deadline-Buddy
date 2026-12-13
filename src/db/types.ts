/**
 * The minimal async SQLite surface the app needs. `expo-sqlite`'s SQLiteDatabase is adapted to this
 * (see client.ts), and tests adapt Node's built-in `node:sqlite`, so the services and migrations
 * run unchanged against either engine.
 */
export type BindValue = string | number | null;

export interface RunResult {
  lastInsertRowId: number;
  changes: number;
}

export interface Db {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params?: BindValue[]): Promise<RunResult>;
  getAllAsync<T>(sql: string, params?: BindValue[]): Promise<T[]>;
  getFirstAsync<T>(sql: string, params?: BindValue[]): Promise<T | null>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}
