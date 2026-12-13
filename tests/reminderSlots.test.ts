process.env.TZ = 'America/New_York'; // has DST; must be set before any Date is created
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GRACE_MS, OVERDUE_REMINDER_DAYS, buildSchedule, computeSlots, localDateKey } from '@/reminders/slots';
import type { Assignment, Subject } from '@/types';

const at = (y: number, m: number, d: number, h = 0, min = 0) => new Date(y, m - 1, d, h, min).getTime();
const base = (over: Partial<Assignment> = {}): Assignment =>
  ({
    id: 'a1',
    title: 'Essay',
    subjectId: 'cs',
    dueAt: at(2026, 6, 20, 17, 0),
    completed: false,
    reminder: { enabled: true, startDaysBefore: 4, hour: 20, minute: 0, mode: 'x' },
    ...over,
  }) as Assignment;
const SUBJECTS = [{ id: 'cs', code: 'CS 101', name: 'x', tone: 'primary' }] as Subject[];

test('default: 8:00 PM every day starting 4 days before the deadline day', () => {
  const s = computeSlots(base(), 'CS 101', at(2026, 6, 1));
  const upcoming = s.filter((x) => x.kind === 'upcoming').map((x) => x.localDate);
  assert.deepEqual(upcoming, ['2026-06-16', '2026-06-17', '2026-06-18', '2026-06-19']);
  assert.ok(s.every((x) => x.hour === 20 && x.minute === 0 && new Date(x.fireAt).getHours() === 20));
});

test('deadline day 8 PM is after a 5 PM deadline, so it is an overdue reminder', () => {
  const s = computeSlots(base(), 'CS 101', at(2026, 6, 1));
  assert.equal(s.find((x) => x.localDate === '2026-06-20')!.kind, 'overdue');
});

test('continues daily after the deadline for OVERDUE_REMINDER_DAYS, then stops', () => {
  const s = computeSlots(base(), 'CS 101', at(2026, 6, 1));
  assert.equal(s[s.length - 1].localDate, '2026-06-27');
  assert.equal(s.length, 4 + 1 + OVERDUE_REMINDER_DAYS);
});

test('already inside the window: only future days are scheduled', () => {
  const s = computeSlots(base(), 'CS 101', at(2026, 6, 18, 21, 0)); // after tonight's 8 PM
  assert.equal(s[0].localDate, '2026-06-19');
});

test('a slot that is due right now survives (grace window), an old one does not', () => {
  assert.equal(computeSlots(base(), 'x', at(2026, 6, 18, 20, 0) + 30_000)[0].localDate, '2026-06-18');
  assert.equal(computeSlots(base(), 'x', at(2026, 6, 18, 20, 0) + GRACE_MS + 1)[0].localDate, '2026-06-19');
});

test('completed or reminder-disabled assignments have no slots', () => {
  assert.deepEqual(computeSlots(base({ completed: true }), 'x', 0), []);
  assert.deepEqual(computeSlots(base({ reminder: { enabled: false, startDaysBefore: 4, hour: 20, minute: 0, mode: 'x' } }), 'x', 0), []);
});

test('custom interval and time are respected', () => {
  const s = computeSlots(base({ reminder: { enabled: true, startDaysBefore: 1, hour: 7, minute: 30, mode: 'x' } }), 'x', at(2026, 6, 1));
  assert.deepEqual(s.slice(0, 2).map((x) => [x.localDate, x.hour, x.minute]), [['2026-06-19', 7, 30], ['2026-06-20', 7, 30]]);
});

test('rescheduling: a new deadline produces a different, non-overlapping id set', () => {
  const now = at(2026, 6, 1);
  const before = new Set(computeSlots(base(), 'x', now).map((x) => x.id));
  const after = new Set(computeSlots(base({ dueAt: at(2026, 6, 25, 17, 0) }), 'x', now).map((x) => x.id));
  assert.ok(before.has('a1@2026-06-16'));
  assert.ok(!after.has('a1@2026-06-16'));
  assert.ok(after.has('a1@2026-06-21'));
});

test('ids are deterministic and unique (duplicate prevention)', () => {
  const now = at(2026, 6, 1);
  const a = buildSchedule([base(), base({ id: 'a2' })], SUBJECTS, now);
  const b = buildSchedule([base(), base({ id: 'a2' })], SUBJECTS, now);
  assert.deepEqual(a, b);
  assert.equal(new Set(a.map((x) => x.id)).size, a.length);
});

test('DST end (US, 1 Nov 2026): every reminder stays at 8:00 PM local wall-clock', () => {
  const s = computeSlots(base({ dueAt: at(2026, 11, 4, 12, 0) }), 'x', at(2026, 10, 20));
  assert.deepEqual(s.slice(0, 4).map((x) => x.localDate), ['2026-10-31', '2026-11-01', '2026-11-02', '2026-11-03']);
  for (const x of s) assert.equal(new Date(x.fireAt).getHours(), 20);
  // 31 Oct 8 PM -> 1 Nov 8 PM spans the 2 AM fall-back, so the real gap is 25h, not 24h
  const gap = (s[1].fireAt - s[0].fireAt) / 3_600_000;
  assert.equal(gap, 25);
});

test('DST start (US, 8 Mar 2026): gap is 23h and the time stays 8:00 PM', () => {
  const s = computeSlots(base({ dueAt: at(2026, 3, 11, 12, 0) }), 'x', at(2026, 3, 1));
  const d = s.find((x) => x.localDate === '2026-03-08')!;
  const prev = s.find((x) => x.localDate === '2026-03-07')!;
  assert.equal((d.fireAt - prev.fireAt) / 3_600_000, 23);
  assert.equal(new Date(d.fireAt).getHours(), 20);
});

test('cap keeps the soonest slots across assignments', () => {
  const now = at(2026, 6, 1);
  const list = Array.from({ length: 30 }, (_, i) => base({ id: `x${i}`, dueAt: at(2026, 6, 20 + (i % 5), 17, 0) }));
  const s = buildSchedule(list, SUBJECTS, now, 60);
  assert.equal(s.length, 60);
  for (let i = 1; i < s.length; i++) assert.ok(s[i - 1].fireAt <= s[i].fireAt);
});

test('localDateKey pads month and day', () => assert.equal(localDateKey(new Date(2026, 0, 5)), '2026-01-05'));
