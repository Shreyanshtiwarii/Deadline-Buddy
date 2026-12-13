import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LATEST_SCHEMA_VERSION, MIGRATIONS, migrate } from '@/db/migrations';
import { openTestDb } from './helpers/nodeSqlite';

const version = async (db: ReturnType<typeof openTestDb>) => (await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))!.user_version;
const tables = async (db: ReturnType<typeof openTestDb>) =>
  (await db.getAllAsync<{ name: string }>("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")).map((t) => t.name);

test('fresh database is migrated to the latest version', async () => {
  const db = openTestDb();
  const r = await migrate(db);
  assert.equal(r.from, 0);
  assert.equal(r.to, LATEST_SCHEMA_VERSION);
  assert.equal(await version(db), LATEST_SCHEMA_VERSION);
  assert.deepEqual(await tables(db), ['assignments', 'settings', 'subjects', 'subtasks']);
});

test('migrating twice is a no-op', async () => {
  const db = openTestDb();
  await migrate(db);
  const again = await migrate(db);
  assert.equal(again.applied.length, 0);
});

test('upgrading from v1 keeps existing data', async () => {
  const db = openTestDb();
  await migrate(db, MIGRATIONS.slice(0, 1));
  assert.equal(await version(db), 1);
  await db.runAsync("INSERT INTO subjects (id, code, name, tone, created_at) VALUES ('s','CS1','x','primary',1)");
  await db.runAsync(
    `INSERT INTO assignments (id,title,subject_id,deadline,assigned_at,created_at,updated_at) VALUES ('a','Keep me','s',5,1,1,1)`,
  );
  const r = await migrate(db);
  assert.equal(r.from, 1);
  assert.equal(await version(db), LATEST_SCHEMA_VERSION);
  assert.equal((await db.getFirstAsync<{ title: string }>("SELECT title FROM assignments WHERE id='a'"))!.title, 'Keep me');
  assert.ok((await tables(db)).includes('settings'));
});

test('a failing migration rolls back and leaves the version untouched', async () => {
  const db = openTestDb();
  await migrate(db, MIGRATIONS.slice(0, 1));
  const bad = [...MIGRATIONS.slice(0, 1), { version: 2, name: 'bad', up: ['CREATE TABLE ok (id INTEGER)', 'THIS IS NOT SQL'] }];
  await assert.rejects(() => migrate(db, bad));
  assert.equal(await version(db), 1);
  assert.ok(!(await tables(db)).includes('ok'));
});

test('refuses a database created by a newer app version', async () => {
  const db = openTestDb();
  await migrate(db);
  await db.execAsync(`PRAGMA user_version = ${LATEST_SCHEMA_VERSION + 1}`);
  await assert.rejects(() => migrate(db), /newer/i);
});

test('schema defaults: reminder 4 days at 8:00 PM', async () => {
  const db = openTestDb();
  await migrate(db);
  await db.runAsync("INSERT INTO subjects (id, code, name, tone, created_at) VALUES ('s','C','n','neutral',1)");
  await db.runAsync("INSERT INTO assignments (id,title,subject_id,deadline,assigned_at,created_at,updated_at) VALUES ('a','t','s',1,1,1,1)");
  const row = (await db.getFirstAsync<{ reminder_days: number; reminder_hour: number; reminder_minute: number; completed: number }>('SELECT * FROM assignments'))!;
  assert.deepEqual([row.reminder_days, row.reminder_hour, row.reminder_minute, row.completed], [4, 20, 0, 0]);
});
