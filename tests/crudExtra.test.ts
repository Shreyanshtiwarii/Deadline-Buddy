import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openTestDb } from './helpers/nodeSqlite';
import { migrate } from '@/db/migrations';
import { createServices } from '@/services';
import { buildAssignment } from '@/domain/assignmentRules';
import { CS, MA, MS_DAY, NOW, draft, freshServices } from './helpers/fixtures';

test('text round-trips exactly: unicode, emoji, quotes, SQL metacharacters, very long notes', async () => {
  const s = await freshServices();
  const title = `Étude 日本語 🚀 "quoted" 'single' ; DROP TABLE assignments; -- % _ \\`;
  const notes = 'line1\nline2\t\u0000-free ' + 'x'.repeat(50_000);
  const a = await s.assignments.create(draft({ title, description: notes.replace('\u0000', '') }));
  const back = (await s.assignments.getById(a.id))!;
  assert.equal(back.title, title);
  assert.equal(back.description.length, notes.length - 1);
  assert.equal((await s.assignments.counts()).all, 1);
});

test('50 concurrent creates and updates lose nothing', async () => {
  const s = await freshServices();
  const made = await Promise.all(Array.from({ length: 50 }, (_, i) => s.assignments.create(draft({ title: `T${i}` }), { id: `c${i}` })));
  assert.equal(made.length, 50);
  await Promise.all(made.map((a, i) => s.assignments.update(a.id, draft({ title: `U${i}`, subjectId: i % 2 ? MA.id : CS.id }))));
  const all = await s.assignments.listAll();
  assert.equal(all.length, 50);
  assert.ok(all.every((a) => a.title.startsWith('U')));
});

test('a failed insert leaves nothing behind (transaction rollback)', async () => {
  const s = await freshServices();
  const bad = buildAssignment(draft({ subjectId: 'does-not-exist' }), { id: 'bad', now: NOW });
  bad.subtasks = [{ id: 'st1', title: 'orphan?', done: false }];
  await assert.rejects(() => s.assignments.insert(bad), /FOREIGN KEY/i);
  assert.equal((await s.db.getFirstAsync<{ n: number }>('SELECT COUNT(*) n FROM subtasks'))!.n, 0);
  assert.equal(await s.assignments.getById('bad'), null);
});

test('a failed update keeps the previous values (rollback)', async () => {
  const s = await freshServices();
  const a = await s.assignments.create(draft({ title: 'Original' }));
  await assert.rejects(() => s.assignments.update(a.id, draft({ title: 'Changed', subjectId: 'does-not-exist' })), /FOREIGN KEY/i);
  assert.equal((await s.assignments.getById(a.id))!.title, 'Original');
});

test('deadline boundaries: epoch ms stored exactly, past and far-future dates, overdue is strictly "before now"', async () => {
  const s = await freshServices();
  const exact = await s.assignments.create(draft({ title: 'exact', dueAt: NOW }));
  const past = await s.assignments.create(draft({ title: 'past', dueAt: NOW - 1 }));
  const far = await s.assignments.create(draft({ title: 'far', dueAt: new Date(2099, 11, 31, 23, 59).getTime() }));
  assert.equal((await s.assignments.getById(exact.id))!.dueAt, NOW);
  assert.equal((await s.assignments.getById(far.id))!.dueAt, new Date(2099, 11, 31, 23, 59).getTime());
  assert.deepEqual((await s.assignments.list({ filter: 'overdue', now: NOW })).map((a) => a.id), [past.id]);
});

test('persistence across restarts: edits, deletes, completion and subtasks all survive; deleted rows stay deleted', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'db-'));
  const file = join(dir, 'app.db');
  try {
    let db = openTestDb(file);
    await migrate(db);
    let s = createServices(db);
    await s.subjects.create(CS);
    const keep = await s.assignments.create(draft({ title: 'keep' }), { id: 'keep' });
    const gone = await s.assignments.create(draft({ title: 'gone' }), { id: 'gone' });
    await s.db.runAsync("INSERT INTO subtasks (id, assignment_id, title, done, position) VALUES ('s1','keep','a',0,0),('s2','keep','b',0,1)");
    await s.assignments.toggleSubtask(keep.id, 's1');
    await s.assignments.update(keep.id, draft({ title: 'keep (edited)', dueAt: NOW + 9 * MS_DAY, priority: 'high' }));
    await s.assignments.remove(gone.id);
    db.close();

    db = openTestDb(file);
    await migrate(db);
    s = createServices(db);
    const all = await s.assignments.listAll();
    assert.deepEqual(all.map((a) => a.id), ['keep']);
    assert.equal(all[0].title, 'keep (edited)');
    assert.equal(all[0].priority, 'high');
    assert.deepEqual(all[0].subtasks.map((t) => [t.id, t.done]), [['s1', true], ['s2', false]]);
    assert.equal(all[0].progress, 50);
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('queries use indexes where it matters (overdue, calendar range, next due)', async () => {
  const s = await freshServices();
  await s.assignments.create(draft());
  const plan = async (sql: string, params: (string | number)[]) =>
    (await s.db.getAllAsync<{ detail: string }>(`EXPLAIN QUERY PLAN ${sql}`, params)).map((r) => r.detail).join(' | ');
  assert.match(await plan('SELECT * FROM assignments WHERE completed = 0 AND deadline < ?', [NOW]), /USING (COVERING )?INDEX/);
  assert.match(await plan('SELECT * FROM assignments WHERE deadline >= ? AND deadline < ? ORDER BY deadline', [NOW, NOW + 1]), /USING (COVERING )?INDEX/);
  assert.match(await plan('SELECT * FROM assignments WHERE completed = 0 AND deadline >= ? ORDER BY deadline LIMIT 1', [NOW]), /USING (COVERING )?INDEX/);
  assert.match(await plan('SELECT * FROM subtasks WHERE assignment_id IN (?)', ['x']), /USING (COVERING )?INDEX/);
});
