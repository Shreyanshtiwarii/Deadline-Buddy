import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ValidationError } from '@/domain/assignmentRules';
import { DEFAULT_REMINDER_DAYS, DEFAULT_REMINDER_HOUR, DEFAULT_REMINDER_MINUTE } from '@/constants/defaults';
import { CS, MA, MS_DAY, NOW, draft, freshServices } from './helpers/fixtures';

test('create: stores every field and returns it', async () => {
  const s = await freshServices();
  const a = await s.assignments.create(draft({ title: '  Essay  ', priority: 'high', description: 'Write 5 pages\nsecond line' }), { now: NOW });
  assert.equal(a.title, 'Essay');
  assert.equal(a.subjectId, CS.id);
  assert.equal(a.priority, 'high');
  assert.equal(a.completed, false);
  assert.equal(a.dueAt, NOW + 2 * MS_DAY);
  assert.equal(a.summary, 'Write 5 pages');
  assert.equal(a.reminder.startDaysBefore, 4);
  assert.deepEqual(await s.assignments.getById(a.id), a);
});

test('defaults: reminder is 4 days before at 8:00 PM', () => {
  assert.equal(DEFAULT_REMINDER_DAYS, 4);
  assert.equal(DEFAULT_REMINDER_HOUR, 20);
  assert.equal(DEFAULT_REMINDER_MINUTE, 0);
});

test('create: rejects invalid input and unknown subjects', async () => {
  const s = await freshServices();
  await assert.rejects(() => s.assignments.create(draft({ title: '   ' })), ValidationError);
  await assert.rejects(() => s.assignments.create(draft({ subjectId: '' })), ValidationError);
  await assert.rejects(() => s.assignments.create(draft({ reminder: { enabled: true, startDaysBefore: 99, hour: 20, minute: 0, mode: 'x' } })), ValidationError);
  await assert.rejects(() => s.assignments.create(draft({ subjectId: 'nope' })), /FOREIGN KEY/i);
  assert.equal((await s.assignments.counts()).all, 0);
});

test('update: edits fields and keeps completion state', async () => {
  const s = await freshServices();
  const a = await s.assignments.create(draft());
  await s.assignments.setCompleted(a.id, true, NOW);
  const u = (await s.assignments.update(a.id, draft({ title: 'Renamed', subjectId: MA.id, priority: 'normal', dueAt: NOW + 9 * MS_DAY, description: 'new notes', reminder: { enabled: false, startDaysBefore: 2, hour: 9, minute: 30, mode: 'Chime & Pulse' } })))!;
  assert.equal(u.title, 'Renamed');
  assert.equal(u.subjectId, MA.id);
  assert.equal(u.priority, 'normal');
  assert.equal(u.dueAt, NOW + 9 * MS_DAY);
  assert.equal(u.description, 'new notes');
  assert.deepEqual([u.reminder.enabled, u.reminder.startDaysBefore, u.reminder.hour, u.reminder.minute], [false, 2, 9, 30]);
  assert.equal(u.completed, true);
  assert.equal(await s.assignments.update('missing', draft()), null);
});

test('delete: removes the row and its subtasks; unknown id is a no-op', async () => {
  const s = await freshServices();
  const a = await s.assignments.create(draft());
  await s.db.runAsync("INSERT INTO subtasks (id, assignment_id, title, done, position) VALUES ('t1', ?, 'x', 0, 0)", [a.id]);
  assert.equal(await s.assignments.remove(a.id), true);
  assert.equal(await s.assignments.getById(a.id), null);
  assert.equal((await s.db.getFirstAsync<{ n: number }>('SELECT COUNT(*) n FROM subtasks'))!.n, 0);
  assert.equal(await s.assignments.remove(a.id), false);
});

test('completed: toggling sets and clears completedAt', async () => {
  const s = await freshServices();
  const a = await s.assignments.create(draft());
  const done = (await s.assignments.setCompleted(a.id, true, NOW))!;
  assert.equal(done.completed, true);
  assert.equal(done.completedAt, NOW);
  assert.equal(done.progress, 100);
  const back = (await s.assignments.setCompleted(a.id, false))!;
  assert.equal(back.completed, false);
  assert.equal(back.completedAt, undefined);
});

test('subtasks: persisted in order and toggled with progress', async () => {
  const s = await freshServices();
  const a = await s.assignments.create(draft());
  await s.db.runAsync("INSERT INTO subtasks (id, assignment_id, title, done, position) VALUES ('b', ?, 'second', 0, 1), ('a', ?, 'first', 0, 0)", [a.id, a.id]);
  let got = (await s.assignments.getById(a.id))!;
  assert.deepEqual(got.subtasks.map((t) => t.title), ['first', 'second']);
  got = (await s.assignments.toggleSubtask(a.id, 'a'))!;
  assert.equal(got.subtasks[0].done, true);
  assert.equal(got.progress, 50);
});

test('removeCompleted deletes only finished assignments', async () => {
  const s = await freshServices();
  const a = await s.assignments.create(draft({ title: 'A' }));
  await s.assignments.create(draft({ title: 'B' }));
  await s.assignments.setCompleted(a.id, true);
  assert.equal(await s.assignments.removeCompleted(), 1);
  assert.deepEqual((await s.assignments.listAll()).map((x) => x.title), ['B']);
});

async function seeded() {
  const s = await freshServices();
  const mk = (title: string, over: Parameters<typeof draft>[0]) => s.assignments.create(draft({ title, ...over }));
  const late = await mk('Late lab', { dueAt: NOW - 2 * MS_DAY, priority: 'high' });
  const soon = await mk('Soon quiz', { dueAt: NOW + 1 * MS_DAY, priority: 'normal', subjectId: MA.id });
  const far = await mk('Far essay', { dueAt: NOW + 10 * MS_DAY, priority: 'high', subjectId: MA.id, description: '50% of grade' });
  const doneOld = await mk('Done old', { dueAt: NOW - 5 * MS_DAY, priority: 'medium' });
  const doneNew = await mk('Done new', { dueAt: NOW - 1 * MS_DAY, priority: 'medium' });
  await s.assignments.setCompleted(doneOld.id, true);
  await s.assignments.setCompleted(doneNew.id, true);
  return { s, late, soon, far, doneOld, doneNew };
}
const titles = (l: { title: string }[]) => l.map((x) => x.title);

test('filters: all / pending / completed / overdue', async () => {
  const { s } = await seeded();
  assert.equal((await s.assignments.list({ filter: 'all', now: NOW })).length, 5);
  assert.deepEqual(titles(await s.assignments.list({ filter: 'pending', now: NOW })), ['Late lab', 'Soon quiz', 'Far essay']);
  assert.deepEqual(titles(await s.assignments.list({ filter: 'completed', now: NOW })), ['Done new', 'Done old']);
  assert.deepEqual(titles(await s.assignments.list({ filter: 'overdue', now: NOW })), ['Late lab']);
});

test('counts match the filters', async () => {
  const { s } = await seeded();
  assert.deepEqual(await s.assignments.counts(NOW), { all: 5, pending: 3, completed: 2, overdue: 1 });
});

test('a completed assignment is never overdue', async () => {
  const { s, late } = await seeded();
  await s.assignments.setCompleted(late.id, true);
  assert.equal((await s.assignments.counts(NOW)).overdue, 0);
});

test('search: title, notes summary, subject code and name; multi-word AND; case-insensitive', async () => {
  const { s } = await seeded();
  assert.deepEqual(titles(await s.assignments.list({ search: 'QUIZ' })), ['Soon quiz']);
  assert.deepEqual(titles(await s.assignments.list({ search: 'ma201', sort: 'priority' })), ['Far essay', 'Soon quiz']);
  assert.deepEqual(titles(await s.assignments.list({ search: 'linear' , sort: 'priority'})), ['Far essay', 'Soon quiz']);
  assert.deepEqual(titles(await s.assignments.list({ search: 'linear essay' })), ['Far essay']);
  assert.deepEqual(titles(await s.assignments.list({ search: 'chapters', filter: 'pending', now: NOW })), ['Late lab', 'Soon quiz']);
  assert.deepEqual(await s.assignments.list({ search: 'zzz' }), []);
});

test('search treats % _ and quotes literally (no injection)', async () => {
  const { s } = await seeded();
  assert.deepEqual(titles(await s.assignments.list({ search: '50%' })), ['Far essay']);
  assert.deepEqual(await s.assignments.list({ search: '%%%' }), []);
  assert.deepEqual(await s.assignments.list({ search: "x'; DROP TABLE assignments;--" }), []);
  assert.equal((await s.assignments.counts()).all, 5);
});

test('sort: deadline (pending asc, completed last/recent first)', async () => {
  const { s } = await seeded();
  assert.deepEqual(titles(await s.assignments.list({ sort: 'deadline' })), ['Late lab', 'Soon quiz', 'Far essay', 'Done new', 'Done old']);
});

test('sort: priority high first then deadline', async () => {
  const { s } = await seeded();
  assert.deepEqual(titles(await s.assignments.list({ sort: 'priority' })), ['Late lab', 'Far essay', 'Done old', 'Done new', 'Soon quiz']);
});

test('sort: subject code then deadline', async () => {
  const { s } = await seeded();
  const got = titles(await s.assignments.list({ sort: 'subject' }));
  assert.deepEqual(got, ['Done old', 'Late lab', 'Done new', 'Soon quiz', 'Far essay']);
});

test('includeIds keeps just-completed items visible in the Pending filter', async () => {
  const { s, soon } = await seeded();
  await s.assignments.setCompleted(soon.id, true);
  assert.ok(!titles(await s.assignments.list({ filter: 'pending', now: NOW })).includes('Soon quiz'));
  assert.ok(titles(await s.assignments.list({ filter: 'pending', now: NOW, includeIds: [soon.id] })).includes('Soon quiz'));
});

test('calendar: listDueBetween is [from, to) and nextDueAfter skips completed', async () => {
  const { s, soon, far } = await seeded();
  assert.deepEqual(titles(await s.assignments.listDueBetween(NOW, NOW + 10 * MS_DAY)), ['Soon quiz']);
  assert.deepEqual(titles(await s.assignments.listDueBetween(NOW, NOW + 10 * MS_DAY + 1)), ['Soon quiz', 'Far essay']);
  assert.equal((await s.assignments.nextDueAfter(NOW))!.id, soon.id);
  await s.assignments.setCompleted(soon.id, true);
  assert.equal((await s.assignments.nextDueAfter(NOW))!.id, far.id);
  assert.equal(await s.assignments.nextDueAfter(NOW + 30 * MS_DAY), null);
});

test('limit caps the result', async () => {
  const { s } = await seeded();
  assert.equal((await s.assignments.list({ limit: 2 })).length, 2);
});
