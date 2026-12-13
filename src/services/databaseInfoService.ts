import type { Db } from '@/db/types';
import type { StorageStats } from '@/types';

/** Numbers for Settings > Local Data & Storage. */
export class DatabaseInfoService {
  constructor(private readonly db: Db) {}

  async stats(): Promise<StorageStats> {
    const count = async (table: string) => (await this.db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`))?.n ?? 0;
    const pageCount = (await this.db.getFirstAsync<{ page_count: number }>('PRAGMA page_count'))?.page_count ?? 0;
    const pageSize = (await this.db.getFirstAsync<{ page_size: number }>('PRAGMA page_size'))?.page_size ?? 0;
    const version = (await this.db.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0;
    return {
      assignments: await count('assignments'),
      subtasks: await count('subtasks'),
      subjects: await count('subjects'),
      sizeBytes: pageCount * pageSize,
      schemaVersion: version,
    };
  }
}
