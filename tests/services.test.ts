import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { migrate, LATEST_SCHEMA_VERSION } from '@/db/migrations';
import { openTestDb } from './helpers/nodeSqlite';
import { createServices } from '@/services';
import { SEED_DEMO_DATA, seedIfNeeded } from '@/db/seed';
import { DEFAULT_SETTINGS } from '@/services/settingsService';
import { ValidationError, buildSubject } from '@/domain/assignmentRules';
import { CS, MA, NOW, draft, freshServices } from './helpers/fixtures';

test('settings: defaults are 8:00 PM, 4 days, vibration on, system theme', async () => {
  const s = await freshServices();
  const st = await s.settings.load();
  assert.deepEqual(st, DEFAULT_SETTINGS);
  assert.deepEqual([st.reminderHour, st.reminderMinute, st.reminderIntervalDays], [20, 0, 4]);
});

test('settings: partial updates persist and validate', async () => {
  const s = await freshServices();
  const st = await s.settings.update({ reminderHour: 7, reminderMinute: 45, vibration: false, themeMode: 'dark' });
  assert.deepEqual([st.reminderHour, st.reminderMinute, st.vibration, st.themeMode, st.reminderIntervalDays], [7, 45, false, 'dark', 4]);
  await assert.rejects(() => s.settings.update({ reminderHour: 24 }), ValidationError);
  await assert.rejects(() => s.settings.update({ reminderIntervalDays: -1 }), ValidationError);
  assert.equal((await s.settings.load()).reminderHour, 7);
});

test('settings: corrupt stored values fall back to defaults', async () => {
  const s = await freshServices();
  await s.db.runAsync("INSERT INTO settings (key, value) VALUES ('reminder_hour','banana'), ('theme_mode','neon')");
  const st = await s.settings.load();
  assert.equal(st.reminderHour, 20);
  assert.equal(st.themeMode, 'system');
});

test('subjects: unique code (case-insensitive), idempotent create, restricted delete', async () => {
  const s = await freshServices();
  const again = await s.subjects.create({ ...CS, id: 'other', code: 'cs101' });
  assert.equal(again.id, CS.id);
  assert.equal((await s.subjects.list()).length, 2);
  await s.assignments.create(draft());
  await assert.rejects(() => s.subjects.remove(CS.id), /FOREIGN KEY/i);
  assert.equal(await s.subjects.remove(MA.id), true);
});

test('buildSubject: normalises code and refuses duplicates', () => {
  const made = buildSubject(' bio 101 ', 'Biology', [CS])!;
  assert.equal(made.code, 'BIO 101');
  assert.equal(buildSubject('cs101', 'dup', [CS]), undefined);
});

test('storage stats count rows and report schema version', async () => {
  const s = await freshServices();
  await s.assignments.create(draft());
  const st = await s.info.stats();
  assert.deepEqual([st.assignments, st.subjects, st.subtasks, st.schemaVersion], [1, 2, 0, LATEST_SCHEMA_VERSION]);
  assert.ok(st.sizeBytes > 0);
});

test('seed: runs once, and never re-adds demo data after deletion', async () => {
  const s = await freshServices();
  assert.equal(await seedIfNeeded(s, NOW, true), true);
  const n = (await s.assignments.counts(NOW)).all;
  assert.ok(n > 0);
  assert.equal(await seedIfNeeded(s, NOW, true), false);
  await s.assignments.removeCompleted();
  for (const a of await s.assignments.listAll()) await s.assignments.remove(a.id);
  await seedIfNeeded(s, NOW, true);
  assert.equal((await s.assignments.counts(NOW)).all, 0);
});

test('persistence: data survives closing and reopening the database file', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'db-'));
  const file = join(dir, 'app.db');
  try {
    let db = openTestDb(file);
    await migrate(db);
    let s = createServices(db);
    await s.subjects.create(CS);
    const a = await s.assignments.create(draft({ title: 'Survives restart', priority: 'high' }));
    await s.assignments.setCompleted(a.id, true, NOW);
    await s.settings.update({ reminderHour: 6, themeMode: 'dark' });
    db.close();

    db = openTestDb(file); // "app restart"
    const r = await migrate(db);
    assert.equal(r.applied.length, 0);
    s = createServices(db);
    const back = (await s.assignments.getById(a.id))!;
    assert.equal(back.title, 'Survives restart');
    assert.equal(back.priority, 'high');
    assert.equal(back.completed, true);
    assert.equal(back.completedAt, NOW);
    const st = await s.settings.load();
    assert.deepEqual([st.reminderHour, st.themeMode], [6, 'dark']);
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('seed: default is an empty app (no demo assignments) but subjects exist for the Add form', async () => {
  const s = await freshServices();
  assert.equal(SEED_DEMO_DATA, process.env.EXPO_PUBLIC_SEED_DEMO_DATA === 'true');
  assert.equal(await seedIfNeeded(s, NOW, false), true);
  assert.equal((await s.assignments.counts(NOW)).all, 0);
  assert.ok((await s.subjects.list()).length > 0);
});
