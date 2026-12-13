import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Assignment } from '@/types';
import { onTimeCompletionRate } from '@/utils/assignments';

const H = 3_600_000;
const mk = (o: Partial<Assignment>) => ({ id: 'x', dueAt: 100 * H, completed: false, subtasks: [], ...o }) as Assignment;

test('pacing: null (hidden) with no completed tasks, pending ones do not count', () => {
  assert.equal(onTimeCompletionRate([]), null);
  assert.equal(onTimeCompletionRate([mk({}), mk({ completed: false, completedAt: 1 })]), null);
});

test('pacing: counts on-time completions, boundary is inclusive, rounds to a whole percent', () => {
  const list = [
    mk({ completed: true, completedAt: 90 * H }),
    mk({ completed: true, completedAt: 100 * H }), // exactly at the due time = on time
    mk({ completed: true, completedAt: 100 * H + 1 }), // late
    mk({}),
  ];
  assert.deepEqual(onTimeCompletionRate(list), { percent: 67, onTime: 2, total: 3 });
});

test('pacing: completed tasks without a completion time are not guessed at', () => {
  assert.equal(onTimeCompletionRate([mk({ completed: true })]), null);
  assert.deepEqual(onTimeCompletionRate([mk({ completed: true }), mk({ completed: true, completedAt: 1 })]), { percent: 100, onTime: 1, total: 1 });
});
