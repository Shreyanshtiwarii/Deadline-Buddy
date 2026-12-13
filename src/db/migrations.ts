import type { Db } from './types';

export interface Migration {
  /** Strictly increasing, starting at 1. Stored in `PRAGMA user_version`. */
  version: number;
  name: string;
  /** Statements run in order inside one transaction together with the version bump. */
  up: string[];
}

/**
 * Append-only list. Never edit a migration that has shipped; add a new one instead.
 * Timestamps are epoch milliseconds (INTEGER); booleans are 0/1 INTEGERs.
 */
export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'create_core_tables',
    up: [
      `CREATE TABLE subjects (
        id         TEXT PRIMARY KEY NOT NULL,
        code       TEXT NOT NULL UNIQUE COLLATE NOCASE,
        name       TEXT NOT NULL DEFAULT '',
        tone       TEXT NOT NULL DEFAULT 'neutral' CHECK (tone IN ('primary','secondary','neutral')),
        created_at INTEGER NOT NULL
      )`,
      `CREATE TABLE assignments (
        id               TEXT PRIMARY KEY NOT NULL,
        title            TEXT NOT NULL CHECK (length(trim(title)) > 0),
        subject_id       TEXT NOT NULL REFERENCES subjects(id) ON UPDATE CASCADE ON DELETE RESTRICT,
        summary          TEXT NOT NULL DEFAULT '',
        description      TEXT NOT NULL DEFAULT '',
        deadline         INTEGER NOT NULL,
        priority         TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('high','medium','normal')),
        reminder_days    INTEGER NOT NULL DEFAULT 4 CHECK (reminder_days BETWEEN 0 AND 30),
        reminder_hour    INTEGER NOT NULL DEFAULT 20 CHECK (reminder_hour BETWEEN 0 AND 23),
        reminder_minute  INTEGER NOT NULL DEFAULT 0 CHECK (reminder_minute BETWEEN 0 AND 59),
        reminder_enabled INTEGER NOT NULL DEFAULT 1 CHECK (reminder_enabled IN (0,1)),
        reminder_mode    TEXT NOT NULL DEFAULT 'Chime & Pulse',
        completed        INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0,1)),
        completed_at     INTEGER,
        assigned_at      INTEGER NOT NULL,
        progress         INTEGER NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
        estimated_hours  REAL NOT NULL DEFAULT 6,
        instructor       TEXT NOT NULL DEFAULT '',
        section          TEXT,
        portal           TEXT NOT NULL DEFAULT '',
        icon             TEXT NOT NULL DEFAULT 'article',
        detail_icon      TEXT NOT NULL DEFAULT 'article',
        created_at       INTEGER NOT NULL,
        updated_at       INTEGER NOT NULL
      )`,
      `CREATE TABLE subtasks (
        id            TEXT PRIMARY KEY NOT NULL,
        assignment_id TEXT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
        title         TEXT NOT NULL,
        done          INTEGER NOT NULL DEFAULT 0 CHECK (done IN (0,1)),
        position      INTEGER NOT NULL DEFAULT 0
      )`,
    ],
  },
  {
    version: 2,
    name: 'add_settings_and_indexes',
    up: [
      `CREATE TABLE settings (
        key   TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      )`,
      'CREATE INDEX idx_assignments_deadline ON assignments(deadline)',
      'CREATE INDEX idx_assignments_completed_deadline ON assignments(completed, deadline)',
      'CREATE INDEX idx_assignments_subject ON assignments(subject_id)',
      'CREATE INDEX idx_subtasks_assignment ON subtasks(assignment_id, position)',
    ],
  },
];

export const LATEST_SCHEMA_VERSION = MIGRATIONS[MIGRATIONS.length - 1].version;

export interface MigrationResult {
  from: number;
  to: number;
  applied: string[];
}

export function assertValidMigrations(migrations: Migration[]): void {
  migrations.forEach((m, i) => {
    if (m.version !== i + 1) throw new Error(`Migration "${m.name}" has version ${m.version}; expected ${i + 1}`);
  });
}

/** Brings the database up to the latest schema. Safe to call on every launch. */
export async function migrate(db: Db, migrations: Migration[] = MIGRATIONS): Promise<MigrationResult> {
  assertValidMigrations(migrations);
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const from = row?.user_version ?? 0;
  const latest = migrations.length ? migrations[migrations.length - 1].version : 0;
  if (from > latest) {
    throw new Error(`Database schema v${from} is newer than this app supports (v${latest}). Update the app.`);
  }
  const applied: string[] = [];
  for (const m of migrations.filter((x) => x.version > from)) {
    await db.withTransactionAsync(async () => {
      for (const statement of m.up) await db.execAsync(statement);
      await db.execAsync(`PRAGMA user_version = ${m.version}`);
    });
    applied.push(m.name);
  }
  return { from, to: Math.max(from, latest), applied };
}
