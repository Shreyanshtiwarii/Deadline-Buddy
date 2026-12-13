process.env.TZ = 'Asia/Kolkata';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AndroidModel } from './helpers/androidModel';
import { IosModel } from './helpers/iosModel';
import { W, dayIn, hourIn, makeApp, mk } from './helpers/scenario';
import { CS, NOW, draft, freshServices } from './helpers/fixtures';
import { ValidationError, followsDefaultTime, retimeDefaultReminders } from '@/domain/assignmentRules';
import { ReminderService } from '@/reminders/ReminderService';
import type { Assignment, Subject } from '@/types';

const Z = 'Asia/Kolkata';
const EIGHT_PM = { hour: 20, minute: 0 };
const NINE_THIRTY = { hour: 21, minute: 30 };
const at = (a: Assignment) => [a.reminder.hour, a.reminder.minute];
const minuteIn = (epoch: number) => new Date(epoch).getMinutes();

// ------------------------------------------------------------------ pure rule

test('alert time: pending assignments on the old default move, custom times and finished ones stay', () => {
  const list = [
    mk('default', 0),
    mk('custom', 0, { reminder: { enabled: true, startDaysBefore: 4, hour: 7, minute: 15, mode: 'x' } }),
    mk('done', 0, { completed: true }),
    mk('off', 0, { reminder: { enabled: false, startDaysBefore: 4, hour: 20, minute: 0, mode: 'x' } }),
  ];
  const next = retimeDefaultReminders(list, EIGHT_PM, NINE_THIRTY);
  assert.deepEqual(next.map(at), [[21, 30], [7, 15], [20, 0], [21, 30]]);
  assert.equal(next[1], list[1], 'untouched rows keep their identity');
  assert.equal(next[2], list[2]);
  assert.equal(next[3].reminder.enabled, false, 'a paused reminder keeps its time in step but stays paused');
  assert.deepEqual(list.map(at), [[20, 0], [7, 15], [20, 0], [20, 0]], 'input is not mutated');
});

test('alert time: same time or nothing to move returns the same array', () => {
  const list = [mk('a', 0)];
  assert.equal(retimeDefaultReminders(list, EIGHT_PM, EIGHT_PM), list);
  assert.equal(retimeDefaultReminders(list, NINE_THIRTY, { hour: 6, minute: 0 }), list);
  assert.equal(followsDefaultTime(list[0], EIGHT_PM), true);
  assert.equal(followsDefaultTime(list[0], NINE_THIRTY), false);
});

// ------------------------------------------------------------------ SQLite

test('alert time: saved in settings and moves matching pending rows in the database', async () => {
  const s = await freshServices();
  const a = await s.assignments.create(draft({ title: 'On default' }));
  const b = await s.assignments.create(draft({ title: 'Own time', reminder: { enabled: true, startDaysBefore: 4, hour: 6, minute: 45, mode: 'x' } }));
  const c = await s.assignments.create(draft({ title: 'Finished' }));
  await s.assignments.setCompleted(c.id, true);

  const r = await s.settings.setDefaultReminderTime(21, 30);
  assert.equal(r.moved, 1);
  assert.deepEqual([r.settings.reminderHour, r.settings.reminderMinute], [21, 30]);
  assert.deepEqual([(await s.settings.load()).reminderHour, (await s.settings.load()).reminderMinute], [21, 30], 'persisted');
  assert.deepEqual(at((await s.assignments.getById(a.id))!), [21, 30]);
  assert.deepEqual(at((await s.assignments.getById(b.id))!), [6, 45]);
  assert.deepEqual(at((await s.assignments.getById(c.id))!), [20, 0]);
});

test('alert time: changes chain (8 PM -> 9:30 PM -> 7:05 AM) and setting the same time moves nothing', async () => {
  const s = await freshServices();
  const a = await s.assignments.create(draft());
  assert.equal((await s.settings.setDefaultReminderTime(21, 30)).moved, 1);
  assert.equal((await s.settings.setDefaultReminderTime(7, 5)).moved, 1);
  assert.deepEqual(at((await s.assignments.getById(a.id))!), [7, 5]);
  assert.equal((await s.settings.setDefaultReminderTime(7, 5)).moved, 0);
  // A new assignment made after the change starts on the new default (the Add form reads settings).
  const st = await s.settings.load();
  const n = await s.assignments.create(draft({ subjectId: CS.id, reminder: { enabled: true, startDaysBefore: st.reminderIntervalDays, hour: st.reminderHour, minute: st.reminderMinute, mode: 'x' } }));
  assert.deepEqual(at(n), [7, 5]);
});

test('alert time: invalid times are rejected and nothing changes', async () => {
  const s = await freshServices();
  const a = await s.assignments.create(draft());
  await assert.rejects(() => s.settings.setDefaultReminderTime(24, 0), ValidationError);
  await assert.rejects(() => s.settings.setDefaultReminderTime(9, 60), ValidationError);
  await assert.rejects(() => s.settings.setDefaultReminderTime(9.5, 0), ValidationError);
  assert.deepEqual([(await s.settings.load()).reminderHour, (await s.settings.load()).reminderMinute], [20, 0]);
  assert.deepEqual(at((await s.assignments.getById(a.id))!), [20, 0]);
});

test('alert time: survives a restart (new services on the same database file)', async () => {
  const { mkdtempSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const dir = mkdtempSync(join(tmpdir(), 'db-alert-'));
  try {
    const file = join(dir, 'app.db');
    const s1 = await freshServices(file);
    await s1.settings.setDefaultReminderTime(6, 30);
    s1.close();
    const { openTestDb } = await import('./helpers/nodeSqlite');
    const { createServices } = await import('@/services');
    const db = openTestDb(file);
    const st = await createServices(db).settings.load();
    db.close();
    assert.deepEqual([st.reminderHour, st.reminderMinute], [6, 30]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// ------------------------------------------------------------------ reminder service

test('alert time: a reconcile after the change is sent to native (not skipped as identical)', async () => {
  const sent: string[] = [];
  const native = { replaceSchedule: async (json: string) => { sent.push(json); return JSON.parse(json).length; } } as unknown as ConstructorParameters<typeof ReminderService>[0];
  const svc = new ReminderService(native, 60);
  const subjects: Subject[] = [CS];
  let list = [mk('a', NOW + 3 * 86_400_000, { subjectId: CS.id })];
  await svc.reconcile(list, subjects, NOW);
  assert.equal((await svc.reconcile(list, subjects, NOW)).skipped, true);
  list = retimeDefaultReminders(list, EIGHT_PM, NINE_THIRTY);
  const r = await svc.reconcile(list, subjects, NOW);
  assert.equal(r.skipped, false);
  assert.equal(sent.length, 2);
  assert.ok(r.slots.every((x) => x.hour === 21 && x.minute === 30));
});

// ------------------------------------------------------------------ native models

test('alert time (Android model): alarms move from 8 PM to 9:30 PM, same count, nothing rings at 8 PM', async () => {
  const m = new AndroidModel();
  m.zone = Z;
  m.now = W('2026-06-15', 9, 0, Z);
  const app = makeApp(m);
  app.state.assignments = [mk('a', W('2026-06-19', 17, 0, Z))];
  await app.sync();
  const before = m.alarms.size;
  assert.ok([...m.alarms.values()].every((x) => hourIn(x.at, Z) === 20));

  app.state.assignments = retimeDefaultReminders(app.state.assignments, EIGHT_PM, NINE_THIRTY);
  await app.sync();
  assert.equal(m.alarms.size, before, 'no duplicates, no lost days');
  assert.ok([...m.alarms.values()].every((x) => hourIn(x.at, Z) === 21 && minuteIn(x.at) === 30));

  m.advanceTo(W('2026-06-15', 20, 5, Z));
  assert.equal(m.rings.length, 0, 'old 8 PM alarm was cancelled');
  m.advanceTo(W('2026-06-15', 21, 30, Z) + 1000);
  assert.equal(m.rings.length, 1);
  assert.equal(dayIn(m.rings[0].at, Z), '2026-06-15');
});

test('alert time (Android model): moving to a time already past today skips today and keeps tomorrow on', async () => {
  const m = new AndroidModel();
  m.zone = Z;
  m.now = W('2026-06-15', 10, 0, Z);
  const app = makeApp(m);
  app.state.assignments = [mk('a', W('2026-06-19', 17, 0, Z))];
  await app.sync();
  app.state.assignments = retimeDefaultReminders(app.state.assignments, EIGHT_PM, { hour: 7, minute: 0 });
  await app.sync();
  const days = [...m.alarms.values()].map((x) => x.at).sort((x, y) => x - y);
  assert.equal(dayIn(days[0], Z), '2026-06-16');
  assert.ok(days.every((x) => hourIn(x, Z) === 7));
  m.advanceTo(W('2026-06-15', 20, 5, Z));
  assert.equal(m.rings.length, 0);
});

test('alert time (iOS model): pending notifications keep their identifiers and fire at the new time', async () => {
  const m = new IosModel();
  m.now = W('2026-06-15', 9, 0, Z);
  const app = makeApp(m, 60);
  app.state.assignments = [mk('a', W('2026-06-19', 17, 0, Z))];
  await app.sync();
  const ids = [...m.pending.keys()].sort();

  app.state.assignments = retimeDefaultReminders(app.state.assignments, EIGHT_PM, NINE_THIRTY);
  await app.sync();
  assert.deepEqual([...m.pending.keys()].sort(), ids, 'replaced in place, no duplicates');
  assert.ok([...m.pending.values()].every((r) => hourIn(r.fireAt, Z) === 21 && minuteIn(r.fireAt) === 30));

  m.advanceTo(W('2026-06-15', 20, 5, Z));
  assert.equal(m.sounds.length, 0);
  m.advanceTo(W('2026-06-15', 21, 30, Z) + 1000);
  assert.equal(m.sounds.length, 1);
});
