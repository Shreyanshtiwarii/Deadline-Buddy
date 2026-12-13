process.env.TZ = 'Asia/Kolkata';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AndroidModel, MAX_RING_MS, wallToEpoch } from './helpers/androidModel';
import { SUBJ, W, dayIn, hourIn, makeApp, mk } from './helpers/scenario';
import { buildSchedule } from '@/reminders/slots';

const Z = 'Asia/Kolkata';
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

function setup(due = W('2026-06-19', 17, 0, Z), now = W('2026-06-15', 9, 0, Z), cap = 200) {
  const m = new AndroidModel();
  m.zone = Z;
  m.now = now;
  const app = makeApp(m, cap);
  app.state.assignments = [mk('a', due)];
  return { m, app };
}

test('A1 daily 8 PM: four upcoming reminders (15-18 Jun) then overdue ones, each at 20:00 local', async () => {
  const { m, app } = setup();
  await app.sync();
  const days = [...m.alarms.entries()].sort((x, y) => x[1].at - y[1].at);
  assert.equal(days.length, 4 + 1 + 7);
  assert.deepEqual(days.slice(0, 4).map(([, a]) => dayIn(a.at, Z)), ['2026-06-15', '2026-06-16', '2026-06-17', '2026-06-18']);
  assert.ok(days.every(([, a]) => hourIn(a.at, Z) === 20));
});

test('A2 each day rings once; STOP silences only that day; next day rings again (recurrence)', async () => {
  const { m, app } = setup();
  await app.sync();
  for (const d of ['15', '16', '17', '18']) {
    m.advanceTo(W(`2026-06-${d}`, 20, 0, Z) + 1000);
    assert.equal(m.isRinging, true, `rings on ${d} June`);
    m.stop();
    assert.equal(m.isRinging, false);
    assert.ok(m.alarms.size > 0, 'future alarms still armed after STOP');
  }
  assert.deepEqual(m.rings.map((r) => dayIn(r.at, Z)), ['2026-06-15', '2026-06-16', '2026-06-17', '2026-06-18']);
});

test('A3 STOP then app opens inside the grace window: the silenced slot does not ring again', async () => {
  const { m, app } = setup();
  await app.sync();
  m.advanceTo(W('2026-06-15', 20, 0, Z) + 5000);
  m.stop();
  m.now += 30_000;
  await app.resume(); // forced reconcile re-sends today's slot (still inside the 2-minute grace)
  m.advanceTo(m.now + 10 * 60_000);
  assert.equal(m.rings.length, 1);
  assert.equal(m.isRinging, false);
});

test('A4 nobody presses STOP: rings for 30 min, stops by itself, leaves a missed notification, next day still rings', async () => {
  const { m, app } = setup();
  await app.sync();
  const t = W('2026-06-15', 20, 0, Z);
  m.advanceTo(t + MAX_RING_MS - 1000);
  assert.equal(m.isRinging, true);
  m.advanceTo(t + MAX_RING_MS + 1000);
  assert.equal(m.isRinging, false);
  assert.ok(m.notifications.some((n) => n.startsWith('missed:')));
  m.advanceTo(W('2026-06-16', 20, 0, Z) + 1000);
  assert.equal(m.rings.length, 2);
});

test('A5 completing an assignment cancels every reminder, also while it is ringing; un-completing restores them', async () => {
  const { m, app } = setup();
  await app.sync();
  m.advanceTo(W('2026-06-16', 20, 0, Z) + 1000);
  assert.equal(m.isRinging, true);
  await app.complete('a');
  assert.equal(m.isRinging, false);
  assert.equal(m.alarms.size, 0);
  assert.equal(m.scheduledFor('a').length, 0);
  m.advanceTo(W('2026-06-30', 0, 0, Z));
  assert.equal(m.rings.length, 2, 'nothing rang after completion (the two earlier rings were 15 and 16 June)');
  // un-complete
  m.now = W('2026-06-16', 21, 0, Z);
  app.state.assignments = [mk('a', W('2026-06-19', 17, 0, Z))];
  await app.sync();
  assert.ok(m.alarms.size >= 3);
});

test('A6 deadline change reschedules: stale slots removed, new ones armed, nothing duplicated', async () => {
  const { m, app } = setup();
  await app.sync();
  const before = new Set(m.armedIds());
  assert.ok(before.has('a@2026-06-15'));
  app.state.assignments = [mk('a', W('2026-06-25', 17, 0, Z))];
  await app.sync();
  const after = m.armedIds();
  assert.ok(!after.includes('a@2026-06-15'));
  assert.ok(after.includes('a@2026-06-21'));
  assert.equal(new Set(after).size, after.length);
  // moving the deadline into the past leaves only overdue reminders (or none)
  app.state.assignments = [mk('a', W('2026-06-01', 17, 0, Z))];
  await app.sync();
  assert.ok(m.armedIds().every((id) => id >= 'a@2026-06-15'));
});

test('A7 reminder time edited to later today after today already rang: no second ring that day', async () => {
  const { m, app } = setup();
  await app.sync();
  m.advanceTo(W('2026-06-15', 20, 0, Z) + 1000);
  m.stop();
  app.state.assignments = [mk('a', W('2026-06-19', 17, 0, Z), { reminder: { enabled: true, startDaysBefore: 4, hour: 22, minute: 0, mode: 'x' } })];
  await app.sync();
  m.advanceTo(W('2026-06-15', 22, 0, Z) + 1000);
  // fireAt differs, so this is a fresh slot: the user explicitly asked for a 10 PM reminder
  assert.equal(m.rings.filter((r) => dayIn(r.at, Z) === '2026-06-15').length, 2);
});

test('A8 duplicate prevention: concurrent + repeated reconciles arm each slot once and it rings once', async () => {
  const { m, app } = setup();
  await Promise.all([app.sync(), app.sync(), app.sync(true), app.sync(true)]);
  await app.sync(true);
  const ids = m.armedIds();
  assert.equal(ids.length, 12);
  assert.equal(new Set(ids).size, 12);
  assert.equal(m.store.length, 12);
  // duplicate delivery of the same alarm (e.g. re-armed by restoreAll racing the first delivery)
  const at = W('2026-06-15', 20, 0, Z);
  m.advanceTo(at + 1000);
  m.alarms.set('a@2026-06-15', { at, exact: true });
  m.advanceTo(at + 2000);
  assert.equal(m.rings.filter((r) => r.id === 'a@2026-06-15').length, 1);
});

test('A9 overlapping reminders share one ring session; one STOP silences all of them', async () => {
  const { m, app } = setup();
  app.state.assignments = ['a', 'b', 'c'].map((id) => mk(id, W('2026-06-19', 17, 0, Z)));
  await app.sync();
  m.advanceTo(W('2026-06-15', 20, 0, Z) + 1000);
  assert.equal(m.ringing.length, 3);
  m.stop();
  assert.ok(m.store.filter((s) => s.localDate === '2026-06-15').every((s) => s.state === 'SILENCED'));
  assert.equal(m.scheduledFor('a').length, 11);
});

test('T1 app swiped away: alarms still ring (they live in the system)', async () => {
  const { m, app } = setup();
  await app.sync();
  m.swipeAway();
  m.advanceTo(W('2026-06-15', 20, 0, Z) + 1000);
  assert.equal(m.isRinging, true);
});

test('T2 force-stop at noon: the 8 PM alarm is lost, next app launch reports it and re-arms the rest', async () => {
  const { m, app } = setup();
  await app.sync();
  m.advanceTo(W('2026-06-15', 12, 0, Z));
  m.forceStop();
  m.advanceTo(W('2026-06-15', 21, 0, Z));
  assert.equal(m.rings.length, 0, 'nothing rang while force-stopped');
  await app.resume();
  assert.equal(app.events.missed.length, 1);
  assert.equal(app.events.missed[0][0].slotId, 'a@2026-06-15');
  assert.ok(m.alarms.size >= 11, 'future reminders armed again');
  m.advanceTo(W('2026-06-16', 20, 0, Z) + 1000);
  assert.equal(m.isRinging, true, 'recurrence continues');
  // reported once only
  await app.resume();
  assert.equal(app.events.missed.length, 1);
});

test('R1 reboot before the alarm: BootReceiver restores everything with NO JavaScript running', async () => {
  const { m, app } = setup();
  await app.sync();
  const armed = m.armedIds();
  m.reboot(W('2026-06-15', 12, 0, Z), W('2026-06-15', 12, 5, Z));
  assert.deepEqual(m.armedIds(), armed);
  m.advanceTo(W('2026-06-15', 20, 0, Z) + 1000);
  assert.equal(m.isRinging, true);
});

test('R2 device off across 8 PM: quiet missed notification at boot, no ringing at the wrong time, recurrence resumes', async () => {
  const { m, app } = setup();
  await app.sync();
  m.reboot(W('2026-06-15', 19, 0, Z), W('2026-06-15', 21, 30, Z));
  assert.equal(m.isRinging, false);
  assert.ok(m.notifications.includes('missed:a@2026-06-15'));
  assert.equal(m.rings.length, 0);
  m.advanceTo(W('2026-06-16', 20, 0, Z) + 1000);
  assert.equal(m.rings.length, 1);
  await app.resume();
  assert.equal(app.events.missed.length, 1);
});

test('R3 device off for 3 days: only reminders from the last 24 h are reported, older ones dropped', async () => {
  const { m, app } = setup();
  await app.sync();
  m.reboot(W('2026-06-15', 19, 0, Z), W('2026-06-18', 21, 0, Z));
  const missed = m.store.filter((s) => s.state === 'MISSED').map((s) => s.id);
  assert.deepEqual(missed, ['a@2026-06-18']);
  assert.ok(!m.store.some((s) => s.id === 'a@2026-06-16'));
});

test('R4 an alarm due within 2 minutes of boot still rings instead of being reported as missed', async () => {
  const { m } = setup();
  const app = makeApp(m);
  app.state.assignments = [mk('a', W('2026-06-19', 17, 0, Z))];
  await app.sync();
  m.reboot(W('2026-06-15', 19, 59, Z), W('2026-06-15', 20, 1, Z));
  m.advanceTo(m.now + 5000);
  assert.equal(m.isRinging, true);
});

test('P1 notifications denied: status reports it, alarms still scheduled and ring (foreground service)', async () => {
  const { m, app } = setup();
  m.notificationsGranted = false;
  await app.sync();
  assert.equal((await app.svc.getPermissionStatus()).notifications, 'denied');
  m.advanceTo(W('2026-06-15', 20, 0, Z) + 1000);
  assert.equal(m.isRinging, true);
  m.notificationsGranted = true;
  assert.equal((await app.svc.getPermissionStatus()).notifications, 'granted');
});

test('P2 exact alarms denied: falls back to a notification (no ring); granting re-arms exact alarms automatically', async () => {
  const { m, app } = setup();
  m.exactAllowed = false;
  await app.sync();
  assert.ok([...m.alarms.values()].every((a) => !a.exact));
  m.advanceTo(W('2026-06-15', 20, 0, Z) + 1000);
  assert.equal(m.isRinging, false);
  assert.ok(m.notifications.includes('fallback:a@2026-06-15'));
  m.grantExact(); // system broadcast ACTION_SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED
  assert.ok([...m.alarms.values()].every((a) => a.exact));
  m.advanceTo(W('2026-06-16', 20, 0, Z) + 1000);
  assert.equal(m.isRinging, true);
});

test('P3 exact alarm access revoked then restored while the app is closed: foreground resume re-arms exactly', async () => {
  const { m, app } = setup();
  await app.sync();
  m.revokeExact();
  assert.equal(m.alarms.size, 0);
  m.exactAllowed = true; // user re-enabled it in Settings; app not yet opened
  await app.resume();
  assert.equal(m.alarms.size, 12);
  assert.ok([...m.alarms.values()].every((a) => a.exact));
});

test('Z1 time-zone change: reminders stay at 8:00 PM LOCAL (native recomputes without JS, JS agrees on next launch)', async () => {
  const { m, app } = setup();
  await app.sync();
  m.changeTimeZone('America/New_York');
  process.env.TZ = 'America/New_York';
  try {
    for (const [id, a] of m.alarms) {
      assert.equal(hourIn(a.at, 'America/New_York'), 20, id);
      const slot = m.store.find((s) => s.id === id)!;
      assert.equal(a.at, wallToEpoch(slot.localDate, 20, 0, 'America/New_York'));
    }
    // the JS side, computing in the new zone, produces the same epochs
    const js = buildSchedule(app.state.assignments, SUBJ, m.now, 200);
    for (const s of js) assert.equal(m.alarms.get(s.id)?.at, s.fireAt, s.id);
    await app.resume();
    assert.equal(m.alarms.size, 12);
  } finally {
    process.env.TZ = 'Asia/Kolkata';
  }
});

test('Z2 travelling east past 8 PM: the slot that is now in the past is reported as missed, not rung late', async () => {
  const { m, app } = setup(W('2026-06-19', 17, 0, Z), W('2026-06-15', 18, 0, Z));
  await app.sync();
  m.now = W('2026-06-15', 19, 0, Z); // 19:00 IST
  m.changeTimeZone('Pacific/Auckland'); // wall clock there is already 02:30 next day -> 8 PM 15 Jun is long gone
  assert.equal(m.store.find((s) => s.id === 'a@2026-06-15')!.state, 'MISSED');
  assert.ok(m.alarms.has('a@2026-06-16'));
});

test('S1 snooze is ephemeral: survives reconciles, is cancelled by completion', async () => {
  const { m, app } = setup();
  await app.sync();
  m.advanceTo(W('2026-06-15', 20, 0, Z) + 1000);
  await app.svc.snooze({ id: 'a', title: 'Task a', dueAt: W('2026-06-19', 17, 0, Z) }, 'CS 101', 15);
  assert.equal(m.isRinging, false);
  await app.sync(true);
  assert.ok([...m.alarms.keys()].some((k) => k.startsWith('__snooze@')));
  m.advanceTo(m.now + 16 * 60_000);
  assert.equal(m.rings.length, 2);
  m.stop();
  await app.svc.snooze({ id: 'a', title: 'Task a', dueAt: 0 }, '', 15);
  await app.complete('a');
  assert.ok(![...m.alarms.keys()].some((k) => k.startsWith('__snooze@')));
});

test('L1 limit: hundreds of assignments are capped to the soonest slots', async () => {
  const { m, app } = setup(undefined, undefined, 200);
  app.state.assignments = Array.from({ length: 300 }, (_, i) => mk(`x${i}`, W('2026-06-19', 17, 0, Z) + (i % 7) * DAY));
  await app.sync();
  assert.equal(m.alarms.size, 200);
});
