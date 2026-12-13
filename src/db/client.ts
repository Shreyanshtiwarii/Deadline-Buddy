import * as SQLite from 'expo-sqlite';
import { migrate } from './migrations';
import type { Db } from './types';
import { createServices, Services } from '@/services';
import { seedIfNeeded } from './seed';

export const DATABASE_NAME = 'deadline-buddy.db';

/** Wraps expo-sqlite's database in the app's small `Db` interface. */
export function adaptExpoDatabase(raw: SQLite.SQLiteDatabase): Db {
  let depth = 0; // services call each other inside transactions; nested ones join the outer one
  return {
    execAsync: (sql) => raw.execAsync(sql),
    runAsync: async (sql, params = []) => {
      const r = await raw.runAsync(sql, params);
      return { lastInsertRowId: r.lastInsertRowId, changes: r.changes };
    },
    getAllAsync: <T,>(sql: string, params: (string | number | null)[] = []) => raw.getAllAsync<T>(sql, params),
    getFirstAsync: <T,>(sql: string, params: (string | number | null)[] = []) => raw.getFirstAsync<T>(sql, params),
    withTransactionAsync: async (task) => {
      if (depth > 0) return task();
      depth++;
      try {
        await raw.withTransactionAsync(task);
      } finally {
        depth--;
      }
    },
  };
}

let servicesPromise: Promise<Services> | null = null;

/** Opens (once), migrates and seeds the on-device database, then returns the service layer. */
export function getServices(): Promise<Services> {
  if (!servicesPromise) {
    servicesPromise = (async () => {
      const raw = await SQLite.openDatabaseAsync(DATABASE_NAME);
      await raw.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
      const db = adaptExpoDatabase(raw);
      await migrate(db);
      const services = createServices(db);
      await seedIfNeeded(services);
      return services;
    })().catch((e) => {
      servicesPromise = null; // allow a retry
      throw e;
    });
  }
  return servicesPromise;
}
