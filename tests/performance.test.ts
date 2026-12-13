import { test } from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { buildSchedule } from '@/reminders/slots';
import { newId } from '@/domain/assignmentRules';
import { MS_DAY, NOW, draft, freshServices } from './helpers/fixtures';
import type { Assignment } from '@/types';

const N = 3000;
const ms = (t0: number) => Math.round(performance.now() - t0);

test(`performance with ${N} assignments (generous limits; numbers are printed for the report)`, async () => {
  const s = await freshServices();
  const results: Record<string, number> = {};

  let t = performance.now();
  await s.db.withTransactionAsync(async () => {
    for (let i = 0; i < N; i++) {
      const a = await s.assignments.create(draft({ title: `Assignment ${i} report`, priority: (['high', 'medium', 'normal'] as const)[i % 3], dueAt: NOW + ((i % 120) - 30) * MS_DAY, description: `notes ${i}` }), { id: `p${i}`, now: NOW });
      if (i % 5 === 0) await s.db.runAsync("INSERT INTO subtasks (id, assignment_id, title, done, position) VALUES (?,?,?,?,0)", [newId('t'), a.id, 'sub', 0]);
      if (i % 2 === 0) await s.assignments.setCompleted(a.id, true, NOW);
    }
  });
  results.insert3000 = ms(t);

  t = performance.now(); const all = await s.assignments.listAll(); results.listAll = ms(t); assert.equal(all.length, N);
  t = performance.now(); await s.assignments.list({ filter: 'pending', sort: 'priority', now: NOW }); results.filterPendingSortPriority = ms(t);
  t = performance.now(); await s.assignments.list({ filter: 'overdue', now: NOW }); results.filterOverdue = ms(t);
  t = performance.now(); await s.assignments.list({ search: 'report 29', sort: 'subject' }); results.search = ms(t);
  t = performance.now(); await s.assignments.counts(NOW); results.counts = ms(t);
  t = performance.now(); await s.assignments.listDueBetween(NOW, NOW + 42 * MS_DAY); results.calendarMonth = ms(t);
  t = performance.now(); await s.assignments.nextDueAfter(NOW); results.nextDue = ms(t);
  const one = all[1500];
  t = performance.now(); await s.assignments.toggleSubtask(one.id, 'nope'); await s.assignments.setCompleted(one.id, false); results.singleWrite = ms(t);

  t = performance.now();
  const pending = all.filter((a: Assignment) => !a.completed);
  const slots = buildSchedule(pending, [{ id: CS, code: 'CS101', name: '', tone: 'primary' }] as never, NOW, 200);
  results.buildSchedule = ms(t);
  assert.ok(slots.length <= 200);

  console.log('PERF_MS ' + JSON.stringify(results));
  assert.ok(results.listAll < 3000, 'listAll');
  assert.ok(results.search < 500 && results.counts < 200 && results.calendarMonth < 300, 'queries');
  assert.ok(results.singleWrite < 300, 'single write');
  assert.ok(results.buildSchedule < 500, 'buildSchedule');
});
const CS = 'cs101';
