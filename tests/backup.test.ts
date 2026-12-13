import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sha256Hex } from '@/backup/sha256';
import {
  BACKUP_FORMAT_VERSION,
  BackupData,
  BackupError,
  BackupFile,
  MAX_BACKUP_BYTES,
  backupFileName,
  buildBackup,
  checksumOf,
  serializeBackup,
} from '@/backup/format';
import { createServices, Services } from '@/services';
import { migrate, LATEST_SCHEMA_VERSION } from '@/db/migrations';
import { seedIfNeeded } from '@/db/seed';
import { openTestDb } from './helpers/nodeSqlite';
import { CS, MA, MS_DAY, NOW, draft, freshServices } from './helpers/fixtures';

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/** Re-computes counts + checksum after a test edits the data, so the edit reaches row validation. */
function reseal(b: BackupFile): string {
  const out = clone(b);
  out.counts = { subjects: out.data.subjects.length, assignments: out.data.assignments.length, subtasks: out.data.subtasks.length, settings: out.data.settings.length };
  out.checksum = checksumOf(out.data);
  return serializeBackup(out);
}

async function populated(): Promise<{ s: Services & { close(): void }; backup: BackupFile }> {
  const s = await freshServices();
  const a = await s.assignments.create(draft({ title: 'Essay "draft" — ünïcode 🚀', description: "Line 1\nLine 2 'quoted' %_\\", dueAt: NOW + MS_DAY }), { now: NOW });
  await s.assignments.create(draft({ title: 'Lab report', subjectId: MA.id, priority: 'high', dueAt: NOW + 3 * MS_DAY }), { now: NOW });
  await s.assignments.setCompleted(a.id, true, NOW + 1000);
  await s.settings.update({ themeMode: 'dark', reminderHour: 7, reminderMinute: 30, reminderIntervalDays: 3, vibration: false });
  return { s, backup: await s.backup.createBackup('1.0.0', NOW) };
}

// ------------------------------------------------------------------ sha256

test('sha256 matches node:crypto for ascii, unicode, emoji, block boundaries and large input', () => {
  const samples = ['', 'abc', 'The quick brown fox jumps over the lazy dog', 'ünïcödé — 日本語 🚀👩‍💻', 'a'.repeat(55), 'a'.repeat(56), 'a'.repeat(63), 'a'.repeat(64), 'a'.repeat(65), 'x'.repeat(1_000_003), '\ud800 lone surrogate'];
  for (const t of samples) assert.equal(sha256Hex(t), createHash('sha256').update(t, 'utf8').digest('hex'), `length ${t.length}`);
});

// ------------------------------------------------------------------ round trip

test('backup -> JSON text -> validate -> restore into a fresh database reproduces everything', async () => {
  const { s, backup } = await populated();
  const before = { a: await s.assignments.listAll(), subj: await s.subjects.list(), set: await s.settings.load() };

  const text = serializeBackup(backup);
  const checked = s.backup.validate(text);
  assert.ok(checked.ok);
  assert.deepEqual(checked.warnings, []);
  assert.equal(checked.backup.formatVersion, BACKUP_FORMAT_VERSION);
  assert.equal(checked.backup.schemaVersion, LATEST_SCHEMA_VERSION);
  assert.deepEqual(checked.backup.counts, { subjects: 2, assignments: 2, subtasks: 0, settings: 5 });

  const fresh = await freshServices();
  await fresh.subjects.remove(CS.id);
  await fresh.subjects.remove(MA.id);
  const summary = await fresh.backup.restore(checked.backup);
  assert.deepEqual([summary.assignments, summary.subjects], [2, 2]);
  assert.deepEqual(await fresh.assignments.listAll(), before.a);
  assert.deepEqual(await fresh.subjects.list(), before.subj);
  assert.deepEqual(await fresh.settings.load(), before.set);
});

test('subtasks keep their order, state and parent after a round trip', async () => {
  const s = await freshServices();
  const a = await s.assignments.create(draft(), { now: NOW });
  const full = { ...(await s.assignments.getById(a.id))!, subtasks: [{ id: 'st3', title: 'third', done: true }, { id: 'st1', title: 'first', done: false }, { id: 'st2', title: 'second', done: false }] };
  await s.assignments.remove(a.id);
  await s.assignments.insert(full);
  const text = serializeBackup(await s.backup.createBackup('1.0.0', NOW));
  const v = s.backup.validate(text);
  assert.ok(v.ok);
  const t = await freshServices();
  await t.assignments.remove(full.id).catch(() => undefined);
  await t.backup.restore(v.backup);
  const back = (await t.assignments.getById(full.id))!;
  assert.deepEqual(back.subtasks.map((x) => [x.id, x.done]), [['st3', true], ['st1', false], ['st2', false]]);
});

test('the demo dataset (real seed) round-trips exactly', async () => {
  const s = await freshServices();
  await seedIfNeeded(s, NOW, true);
  const before = await s.assignments.listAll();
  assert.ok(before.length > 3 && before.some((x) => x.subtasks.length > 0));
  const v = s.backup.validate(serializeBackup(await s.backup.createBackup('1.0.0', NOW)));
  assert.ok(v.ok);
  const t = await freshServices();
  await t.backup.restore(v.backup);
  assert.deepEqual(await t.assignments.listAll(), before);
});

test('export contains preferences only; internal flags are neither exported nor overwritten', async () => {
  const { s, backup } = await populated();
  await s.settings.setFlag('demo_seeded', '123');
  await s.settings.setFlag('last_backup_at', '456');
  const b2 = await s.backup.createBackup('1.0.0', NOW);
  assert.deepEqual(b2.data.settings.map((x) => x.key).sort(), ['alarm_sound', 'reminder_hour', 'reminder_interval_days', 'reminder_minute', 'theme_mode', 'vibration'].filter((k) => backup.data.settings.some((x) => x.key === k)).sort());
  assert.ok(!b2.data.settings.some((x) => x.key === 'demo_seeded' || x.key === 'last_backup_at'));
  const v = s.backup.validate(serializeBackup(b2));
  assert.ok(v.ok);
  await s.backup.restore(v.backup);
  assert.equal(await s.settings.getFlag('demo_seeded'), '123', 'demo_seeded must survive a restore so demo data is never re-seeded');
  assert.equal(await s.settings.getFlag('last_backup_at'), '456');
});

test('restore REPLACES existing data and reports what it replaced', async () => {
  const { backup } = await populated();
  const target = await freshServices();
  await target.assignments.create(draft({ title: 'Will be replaced' }));
  await target.assignments.create(draft({ title: 'Also replaced' }));
  const v = target.backup.validate(serializeBackup(backup));
  assert.ok(v.ok);
  const r = await target.backup.restore(v.backup);
  assert.equal(r.replaced.assignments, 2);
  assert.deepEqual((await target.assignments.listAll()).map((a) => a.title).sort(), ['Essay "draft" — ünïcode 🚀', 'Lab report']);
});

test('restoring an empty backup clears the data', async () => {
  const empty = await freshServices();
  const v = empty.backup.validate(serializeBackup(await empty.backup.createBackup('1.0.0', NOW)));
  assert.ok(v.ok);
  const { s } = await populated();
  await s.backup.restore(v.backup);
  assert.equal((await s.assignments.counts(NOW)).all, 0);
  assert.equal((await s.subjects.list()).length, 2);
});

test('restored data survives closing and reopening the database file', async () => {
  const { backup } = await populated();
  const dir = mkdtempSync(join(tmpdir(), 'bk-'));
  const file = join(dir, 'app.db');
  try {
    let db = openTestDb(file);
    await migrate(db);
    let s = createServices(db);
    const v = s.backup.validate(serializeBackup(backup));
    assert.ok(v.ok);
    await s.backup.restore(v.backup);
    db.close();
    db = openTestDb(file);
    s = createServices(db);
    assert.equal((await s.assignments.listAll()).length, 2);
    assert.equal((await s.settings.load()).themeMode, 'dark');
    db.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// ------------------------------------------------------------------ validation: the file itself

const codeOf = (r: ReturnType<Services['backup']['validate']>) => (r.ok ? 'ok' : r.error.code);

test('validation rejects files that are not usable backups, with a specific reason', async () => {
  const { s, backup } = await populated();
  const good = serializeBackup(backup);
  const v = (t: string) => s.backup.validate(t);

  assert.equal(codeOf(v('')), 'empty');
  assert.equal(codeOf(v('   \n ')), 'empty');
  assert.equal(codeOf(v('not json at all')), 'not_json');
  assert.equal(codeOf(v(good.slice(0, Math.floor(good.length / 2)))), 'not_json', 'truncated file');
  assert.equal(codeOf(v('[]')), 'not_a_backup');
  assert.equal(codeOf(v('null')), 'not_a_backup');
  assert.equal(codeOf(v('42')), 'not_a_backup');
  assert.equal(codeOf(v(JSON.stringify({ format: 'something-else', data: {} }))), 'not_a_backup');
  assert.equal(codeOf(v('x'.repeat(MAX_BACKUP_BYTES + 1))), 'too_large');

  const hdr = (patch: object) => JSON.stringify({ ...clone(backup), ...patch });
  assert.equal(codeOf(v(hdr({ formatVersion: BACKUP_FORMAT_VERSION + 1 }))), 'newer_format');
  assert.equal(codeOf(v(hdr({ schemaVersion: LATEST_SCHEMA_VERSION + 1 }))), 'newer_schema');
  assert.equal(codeOf(v(hdr({ formatVersion: 'one' }))), 'not_a_backup');
  assert.equal(codeOf(v(hdr({ schemaVersion: undefined }))), 'not_a_backup');
  assert.equal(codeOf(v(hdr({ checksum: undefined }))), 'not_a_backup');
  assert.equal(codeOf(v(hdr({ data: { subjects: [], assignments: [] } }))), 'invalid_data');
  assert.equal(codeOf(v('﻿' + good)), 'ok', 'a UTF-8 byte-order mark is tolerated');
});

test('validation catches a changed file (checksum) and inconsistent counts', async () => {
  const { s, backup } = await populated();
  const edited = clone(backup);
  edited.data.assignments[0].title = 'Quietly edited';
  const r1 = s.backup.validate(JSON.stringify(edited));
  assert.ok(!r1.ok);
  assert.equal(r1.error.code, 'checksum_mismatch');
  assert.match(r1.error.message, /Nothing was restored/);

  const counts = clone(backup);
  counts.counts.assignments = 99;
  const r2 = s.backup.validate(JSON.stringify(counts));
  assert.ok(!r2.ok);
  assert.equal(r2.error.code, 'invalid_data');
  assert.match(r2.error.details[0], /assignments: header says 99, file has 2/);
});

// ------------------------------------------------------------------ validation: the rows (each with a valid checksum)

test('row validation rejects every invalid shape the database would also refuse', async () => {
  const { s, backup } = await populated();
  const cases: [string, (b: BackupFile) => void, RegExp][] = [
    ['empty title', (b) => { b.data.assignments[0].title = '   '; }, /title is empty/],
    ['orphan subject', (b) => { b.data.assignments[0].subject_id = 'nope'; }, /subject that is not in the backup/],
    ['bad priority', (b) => { (b.data.assignments[0] as { priority: string }).priority = 'urgent'; }, /unknown priority/],
    ['progress 101', (b) => { b.data.assignments[0].progress = 101; }, /progress must be 0-100/],
    ['reminder hour 24', (b) => { b.data.assignments[0].reminder_hour = 24; }, /reminder time is invalid/],
    ['reminder days 31', (b) => { b.data.assignments[0].reminder_days = 31; }, /reminder days out of range/],
    ['completed = 2', (b) => { b.data.assignments[0].completed = 2; }, /flags must be 0 or 1/],
    ['deadline is text', (b) => { (b.data.assignments[0] as { deadline: unknown }).deadline = 'tomorrow'; }, /deadline is invalid/],
    ['deadline NaN-like (null)', (b) => { (b.data.assignments[0] as { deadline: unknown }).deadline = null; }, /deadline is invalid/],
    ['fractional deadline', (b) => { b.data.assignments[0].deadline = 1.5; }, /deadline is invalid/],
    ['negative hours', (b) => { b.data.assignments[0].estimated_hours = -1; }, /estimated hours is invalid/],
    ['duplicate assignment id', (b) => { b.data.assignments[1].id = b.data.assignments[0].id; }, /duplicate id/],
    ['duplicate subject code (case-insensitive)', (b) => { b.data.subjects[1].code = b.data.subjects[0].code.toLowerCase(); }, /duplicate course code/],
    ['duplicate subject id', (b) => { b.data.subjects[1].id = b.data.subjects[0].id; }, /duplicate id/],
    ['bad tone', (b) => { (b.data.subjects[0] as { tone: string }).tone = 'rainbow'; }, /unknown colour tone/],
    ['assignment is a string', (b) => { (b.data.assignments as unknown[])[0] = 'oops'; }, /not an object/],
    ['orphan subtask', (b) => { b.data.subtasks.push({ id: 'x1', assignment_id: 'ghost', title: 't', done: 0, position: 0 }); }, /assignment that is not in the backup/],
    ['duplicate subtask id', (b) => { const id = b.data.assignments[0].id; b.data.subtasks.push({ id: 'dup', assignment_id: id, title: 'a', done: 0, position: 0 }, { id: 'dup', assignment_id: id, title: 'b', done: 0, position: 1 }); }, /duplicate id/],
    ['subtask done = true', (b) => { b.data.subtasks.push({ id: 's9', assignment_id: b.data.assignments[0].id, title: 'a', done: true as unknown as number, position: 0 }); }, /done must be 0 or 1/],
    ['duplicate setting key', (b) => { b.data.settings.push({ ...b.data.settings[0] }); }, /duplicate key/],
    ['setting value not text', (b) => { (b.data.settings[0] as { value: unknown }).value = 5; }, /text key and value/],
  ];
  for (const [name, mutate, expected] of cases) {
    const b = clone(backup);
    mutate(b);
    const r = s.backup.validate(reseal(b));
    assert.ok(!r.ok, `${name}: should be rejected`);
    assert.equal(r.error.code, 'invalid_data', name);
    assert.ok(r.error.details.some((d) => expected.test(d)), `${name}: details were ${JSON.stringify(r.error.details)}`);
  }
});

test('many problems are summarised, not dumped (details capped)', async () => {
  const { s, backup } = await populated();
  const b = clone(backup);
  const base = b.data.assignments[0];
  for (let i = 0; i < 80; i++) b.data.assignments.push({ ...base, id: `bad${i}`, title: '' });
  const r = s.backup.validate(reseal(b));
  assert.ok(!r.ok);
  assert.match(r.error.message, /80 invalid records/);
  assert.equal(r.error.details.length, 26);
  assert.match(r.error.details[25], /55 more/);
});

// ------------------------------------------------------------------ sanitising

test('unknown icon names are replaced (the Icon component would crash on them) with a warning', async () => {
  const { s, backup } = await populated();
  const b = clone(backup);
  (b.data.assignments[0] as { icon: string }).icon = 'definitely_not_an_icon';
  (b.data.assignments[0] as { detail_icon: unknown }).detail_icon = 42;
  const r = s.backup.validate(reseal(b));
  assert.ok(r.ok);
  assert.equal(r.backup.data.assignments[0].icon, 'article');
  assert.equal(r.backup.data.assignments[0].detail_icon, 'article');
  assert.match(r.warnings[0], /2 unknown icons were replaced/);
  // prototype-chain names must not count as icons either
  const c = clone(backup);
  (c.data.assignments[0] as { icon: string }).icon = 'toString';
  const rc = s.backup.validate(reseal(c));
  assert.ok(rc.ok);
  assert.equal(rc.backup.data.assignments[0].icon, 'article');
});

test('unknown preferences and extra fields are dropped; nothing unexpected reaches SQL', async () => {
  const { s, backup } = await populated();
  const b = clone(backup);
  b.data.settings.push({ key: 'demo_seeded', value: 'nope' }, { key: 'some_future_setting', value: '1' });
  (b.data.assignments[0] as unknown as Record<string, unknown>).evil = 'DROP TABLE assignments';
  // JSON.parse creates a real own "__proto__" key (an object literal would not), so inject it through text.
  const withProto = JSON.parse(JSON.stringify(b).replace(`"id":"${b.data.assignments[0].id}"`, `"__proto__":{"polluted":true},"id":"${b.data.assignments[0].id}"`)) as BackupFile;
  assert.ok(Object.prototype.hasOwnProperty.call(withProto.data.assignments[0], '__proto__'));
  const r = s.backup.validate(reseal(withProto));
  assert.ok(r.ok);
  assert.match(r.warnings[0], /2 unrecognised preferences were ignored/);
  assert.ok(!('evil' in r.backup.data.assignments[0]));
  assert.ok(!Object.prototype.hasOwnProperty.call(r.backup.data.assignments[0], '__proto__'));
  assert.ok(!r.backup.data.settings.some((x) => x.key === 'demo_seeded'));
  assert.equal(({} as Record<string, unknown>).polluted, undefined);
  await s.backup.restore(r.backup);
  assert.equal((await s.assignments.listAll()).length, 2);
});

test('text with SQL metacharacters, emoji and line breaks is stored literally', async () => {
  const s = await freshServices();
  const nasty = `Robert'); DROP TABLE assignments;-- 😀\n\ttab "quote" \\ back`;
  await s.assignments.create(draft({ title: nasty, description: nasty }));
  const v = s.backup.validate(serializeBackup(await s.backup.createBackup('1.0.0', NOW)));
  assert.ok(v.ok);
  const t = await freshServices();
  await t.backup.restore(v.backup);
  const [a] = await t.assignments.listAll();
  assert.equal(a.title, nasty.trim());
  assert.ok(a.description.includes('DROP TABLE'));
});

// ------------------------------------------------------------------ atomicity

test('a failing restore rolls back completely: existing data and preferences are untouched', async () => {
  const { s, backup } = await populated();
  const before = { a: await s.assignments.listAll(), subj: await s.subjects.list(), set: await s.settings.load() };

  // Bypass the validator on purpose: a row that SQLite itself refuses (FK to a missing subject) after earlier rows were inserted.
  const broken = clone(backup);
  broken.data.assignments[1].subject_id = 'missing-subject';
  await assert.rejects(
    () => s.backup.restore(broken),
    (e: unknown) => e instanceof BackupError && e.code === 'restore_failed' && /nothing was changed/i.test(e.message),
  );
  assert.deepEqual(await s.assignments.listAll(), before.a);
  assert.deepEqual(await s.subjects.list(), before.subj);
  assert.deepEqual(await s.settings.load(), before.set);

  // And a CHECK-constraint violation halfway through the inserts.
  const broken2 = clone(backup);
  broken2.data.assignments[1].progress = 500;
  await assert.rejects(() => s.backup.restore(broken2), BackupError);
  assert.deepEqual(await s.assignments.listAll(), before.a);
});

// ------------------------------------------------------------------ scale + misc

test('3,000 assignments: export, validate and restore stay fast and exact', async () => {
  const s = await freshServices();
  await s.db.withTransactionAsync(async () => {
    for (let i = 0; i < 3000; i++) {
      await s.assignments.create(draft({ title: `Task ${i}`, subjectId: i % 2 ? CS.id : MA.id, dueAt: NOW + i * 3_600_000 }), { id: `id${i}`, now: NOW });
    }
  });
  const t0 = performance.now();
  const backup = await s.backup.createBackup('1.0.0', NOW);
  const t1 = performance.now();
  const text = serializeBackup(backup);
  const t2 = performance.now();
  const v = s.backup.validate(text);
  const t3 = performance.now();
  assert.ok(v.ok);
  const target = await freshServices();
  await target.backup.restore(v.backup);
  const t4 = performance.now();
  console.log(`# backup perf (3000 rows, ${(text.length / 1024 / 1024).toFixed(1)} MB): export ${Math.round(t1 - t0)} ms, serialize ${Math.round(t2 - t1)} ms, validate+sha256 ${Math.round(t3 - t2)} ms, restore ${Math.round(t4 - t3)} ms`);
  assert.equal((await target.assignments.counts(NOW)).all, 3000);
  assert.ok(t3 - t2 < 5000 && t4 - t3 < 10000);
});

test('buildBackup counts, header and file name', () => {
  const data: BackupData = { subjects: [], assignments: [], subtasks: [], settings: [] };
  const b = buildBackup(data, { appVersion: '9.9.9', schemaVersion: 2, now: 5 });
  assert.deepEqual([b.format, b.appVersion, b.exportedAt, b.counts.assignments], ['deadline-buddy-backup', '9.9.9', 5, 0]);
  assert.equal(b.checksum, createHash('sha256').update(JSON.stringify(data)).digest('hex'));
  assert.equal(backupFileName(new Date(2026, 0, 5, 7, 4)), 'deadline-buddy-backup-2026-01-05-0704.json');
});
