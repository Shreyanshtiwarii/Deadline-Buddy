import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ReminderService } from '@/reminders/ReminderService';
import type { ReminderNative, ReminderSlot } from '@/reminders/types';
import type { Assignment, Subject } from '@/types';

const at = (y: number, m: number, d: number, h = 0) => new Date(y, m - 1, d, h).getTime();
const mk = (id: string, due: number, completed = false): Assignment =>
  ({ id, title: id, subjectId: 's', dueAt: due, completed, reminder: { enabled: true, startDaysBefore: 4, hour: 20, minute: 0, mode: 'x' } }) as Assignment;
const SUBJ = [{ id: 's', code: 'S1', name: '', tone: 'neutral' }] as Subject[];
const NOW = at(2026, 6, 1);

/** Fake native layer with the same replace-the-whole-schedule semantics as the Kotlin / Swift code. */
function fakeNative() {
  const armed = new Map<string, ReminderSlot>();
  const calls: string[] = [];
  const native = {
    replaceSchedule: async (json: string) => {
      calls.push('replace');
      armed.clear();
      for (const s of JSON.parse(json) as ReminderSlot[]) armed.set(s.id, s);
      return armed.size;
    },
    cancelForAssignment: async (id: string) => {
      calls.push(`cancel:${id}`);
      for (const [k, v] of armed) if (v.assignmentId === id) armed.delete(k);
    },
    cancelAll: async () => armed.clear(),
    recoverMissed: async () => '[]',
    consumePendingActions: async () => '[]',
  } as unknown as ReminderNative;
  return { native, armed, calls };
}

test('reconcile arms every slot once; repeating it is skipped (no duplicates)', async () => {
  const { native, armed, calls } = fakeNative();
  const svc = new ReminderService(native, 200);
  const a = await svc.reconcile([mk('a', at(2026, 6, 10, 17))], SUBJ, NOW);
  assert.equal(a.skipped, false);
  const n = armed.size;
  assert.ok(n >= 5);
  const b = await svc.reconcile([mk('a', at(2026, 6, 10, 17))], SUBJ, NOW);
  assert.equal(b.skipped, true);
  assert.equal(calls.filter((c) => c === 'replace').length, 1);
  await svc.reconcile([mk('a', at(2026, 6, 10, 17))], SUBJ, NOW, true); // forced: re-sent but still same set
  assert.equal(armed.size, n);
});

test('completing an assignment cancels all of its reminders and leaves others', async () => {
  const { native, armed } = fakeNative();
  const svc = new ReminderService(native, 200);
  const list = [mk('a', at(2026, 6, 10, 17)), mk('b', at(2026, 6, 12, 17))];
  await svc.reconcile(list, SUBJ, NOW);
  await svc.cancelForAssignment('a');
  assert.ok([...armed.values()].every((s) => s.assignmentId === 'b'));
  await svc.reconcile([mk('a', at(2026, 6, 10, 17), true), list[1]], SUBJ, NOW);
  assert.ok([...armed.values()].every((s) => s.assignmentId === 'b'));
  assert.ok(armed.size > 0);
});

test('changing a deadline replaces the old slots with new ones', async () => {
  const { native, armed } = fakeNative();
  const svc = new ReminderService(native, 200);
  await svc.reconcile([mk('a', at(2026, 6, 10, 17))], SUBJ, NOW);
  assert.ok(armed.has('a@2026-06-06'));
  await svc.reconcile([mk('a', at(2026, 6, 20, 17))], SUBJ, NOW);
  assert.ok(!armed.has('a@2026-06-06'));
  assert.ok(armed.has('a@2026-06-16'));
});

test('a cancel queued behind an in-flight reconcile runs after it (no resurrection)', async () => {
  const { native, armed } = fakeNative();
  const svc = new ReminderService(native, 200);
  const list = [mk('a', at(2026, 6, 10, 17))];
  const p1 = svc.reconcile(list, SUBJ, NOW);
  const p2 = svc.cancelForAssignment('a');
  await Promise.all([p1, p2]);
  assert.equal(armed.size, 0);
});

test('without a native module (web / Expo Go) everything is a safe no-op', async () => {
  const svc = new ReminderService(null, 60);
  assert.equal(svc.available, false);
  assert.equal((await svc.reconcile([mk('a', at(2026, 6, 10, 17))], SUBJ, NOW)).skipped, true);
  assert.deepEqual(await svc.recoverMissed(), []);
  assert.equal((await svc.getPermissionStatus()).platform, 'unsupported');
});
