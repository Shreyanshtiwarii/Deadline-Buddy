process.env.TZ = 'Asia/Kolkata';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IosModel } from './helpers/iosModel';
import { W, makeApp, mk } from './helpers/scenario';

const Z = 'Asia/Kolkata';
const DAY = 86_400_000;

function setup(now = W('2026-06-15', 9, 0, Z)) {
  const m = new IosModel();
  m.now = now;
  const app = makeApp(m, 60);
  app.state.assignments = [mk('a', W('2026-06-19', 17, 0, Z))];
  return { m, app };
}

test('I1 schedules 8 PM notifications; each plays its sound once (iOS cannot ring continuously)', async () => {
  const { m, app } = setup();
  await app.sync();
  assert.equal(m.pending.size, 12);
  m.advanceTo(W('2026-06-15', 20, 0, Z) + 1000);
  assert.equal(m.sounds.length, 1);
  m.advanceTo(W('2026-06-15', 23, 0, Z));
  assert.equal(m.sounds.length, 1, 'no repeat, no continuous ringing');
  assert.equal(m.pending.size, 11, 'tomorrow is still scheduled');
});

test('I2 duplicate prevention + rescheduling: same identifiers replace, deadline change swaps the set', async () => {
  const { m, app } = setup();
  await Promise.all([app.sync(), app.sync(true), app.sync(true)]);
  assert.equal(m.pending.size, 12);
  app.state.assignments = [mk('a', W('2026-06-25', 17, 0, Z))];
  await app.sync();
  assert.ok(!m.pending.has('db.slot.a@2026-06-15'));
  assert.ok(m.pending.has('db.slot.a@2026-06-21'));
  assert.equal(m.pending.size, 12);
});

test('I3 completing in the app removes pending AND already-delivered notifications', async () => {
  const { m, app } = setup();
  await app.sync();
  m.advanceTo(W('2026-06-16', 20, 0, Z) + 1000);
  assert.equal(m.delivered.size, 2);
  await app.complete('a');
  assert.equal(m.pending.size, 0);
  assert.equal(m.delivered.size, 0);
});

test('I4 "Mark Done" tapped with the app closed: reminders stop immediately, DB completion applied on next launch', async () => {
  const { m, app } = setup();
  await app.sync();
  m.advanceTo(W('2026-06-15', 20, 0, Z) + 1000);
  m.tapAction('db.slot.a@2026-06-15', 'complete');
  assert.equal(m.pending.size, 0, 'future reminders gone without the app running');
  m.advanceTo(W('2026-06-17', 12, 0, Z));
  assert.equal(m.sounds.length, 1);
  await app.resume();
  assert.deepEqual(app.events.actions.map((a) => a.type), ['complete']);
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(app.state.assignments[0].completed, true);
  assert.equal(m.pending.size, 0, 'the resume reconcile did not resurrect the reminders');
  await app.resume();
  assert.equal(app.events.actions.length, 1, 'actions are consumed once');
});

test('I5 Snooze 1 hour schedules one extra notification, cancelled when the assignment is completed', async () => {
  const { m, app } = setup();
  await app.sync();
  m.advanceTo(W('2026-06-15', 20, 0, Z) + 1000);
  m.tapAction('db.slot.a@2026-06-15', 'snooze');
  m.advanceTo(W('2026-06-15', 21, 5, Z));
  assert.equal(m.sounds.length, 2);
  await app.sync(true); // reconcile must not remove snoozes
  m.tapAction([...m.delivered.keys()].find((k) => k.startsWith('db.snooze.'))!, 'snooze');
  await app.complete('a');
  assert.ok(![...m.pending.keys()].some((k) => k.startsWith('db.snooze.')));
});

test('I6 64-notification limit: only the soonest 60 are scheduled; the window is refilled when the app opens', async () => {
  const { m, app } = setup();
  app.state.assignments = Array.from({ length: 30 }, (_, i) => mk(`x${i}`, W('2026-06-19', 17, 0, Z) + (i % 3) * DAY));
  await app.sync();
  assert.equal(m.pending.size, 60);
  // without opening the app only those 60 can ever fire (documented iOS limit)
  m.advanceTo(W('2026-06-30', 0, 0, Z));
  assert.equal(m.sounds.length, 60);
  // opening the app tops the window up with whatever is still in the future
  m.now = W('2026-06-17', 10, 0, Z);
  m.sounds.length = 0;
  await app.resume();
  assert.ok(m.pending.size > 0 && m.pending.size <= 60);
});

test('I7 delivered-but-unopened reminders are reported once on next launch (missed-reminder recovery)', async () => {
  const { m, app } = setup();
  await app.sync();
  m.advanceTo(W('2026-06-16', 20, 0, Z) + 1000);
  await app.resume();
  assert.equal(app.events.missed.length, 1);
  assert.equal(app.events.missed[0].length, 2);
  assert.equal(m.delivered.size, 0);
  await app.resume();
  assert.equal(app.events.missed.length, 1);
});

test('I8 permission denied: nothing is delivered; after it is restored the app re-schedules on next foreground', async () => {
  const { m, app } = setup();
  m.authorization = 'denied';
  await app.sync();
  m.advanceTo(W('2026-06-15', 20, 0, Z) + 1000);
  assert.equal(m.sounds.length, 0);
  assert.equal((await app.svc.getPermissionStatus()).notifications, 'denied');
  m.authorization = 'granted';
  await app.resume();
  m.advanceTo(W('2026-06-16', 20, 0, Z) + 1000);
  assert.equal(m.sounds.length, 1);
});

test('I9 past slots are never handed to iOS (a past calendar trigger would be rejected)', async () => {
  const { m, app } = setup(W('2026-06-17', 21, 0, Z));
  await app.sync();
  assert.ok([...m.pending.values()].every((r) => r.fireAt > m.now));
});
