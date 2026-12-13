import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

interface Probe { tz: string; upcoming: { day: string; hour: number; minute: number; fireAt: number }[] }

function probe(tz: string, y: number, m: number, d: number, h = 17, min = 0, startDays = 4): Probe {
  const r = spawnSync(process.execPath, ['--import', 'tsx', join(__dirname, 'helpers', 'tzProbe.ts'), ...[y, m, d, h, min, startDays].map(String)], { env: { ...process.env, TZ: tz }, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout.trim().split('\n').pop()!) as Probe;
}

const ZONES = ['Asia/Kolkata', 'UTC', 'Europe/London', 'America/Los_Angeles', 'Pacific/Auckland', 'Australia/Lord_Howe', 'Asia/Kathmandu', 'Pacific/Kiritimati'];

for (const tz of ZONES) {
  test(`reminders are four days of 8:00 PM local in ${tz}`, () => {
    const p = probe(tz, 2026, 6, 19);
    assert.deepEqual(p.upcoming.map((u) => u.day), ['2026-06-15', '2026-06-16', '2026-06-17', '2026-06-18']);
    assert.ok(p.upcoming.every((u) => u.hour === 20 && u.minute === 0), JSON.stringify(p.upcoming));
  });
}

test('DST end / start keep 8:00 PM local and produce 25 h / 23 h gaps (America/Los_Angeles)', () => {
  const end = probe('America/Los_Angeles', 2026, 11, 4); // fall back 1 Nov 2026
  assert.ok(end.upcoming.every((u) => u.hour === 20));
  const i = end.upcoming.findIndex((u) => u.day === '2026-11-01');
  assert.equal((end.upcoming[i].fireAt - end.upcoming[i - 1].fireAt) / 3_600_000, 25);
  const start = probe('America/Los_Angeles', 2026, 3, 11); // spring forward 8 Mar 2026
  assert.ok(start.upcoming.every((u) => u.hour === 20));
  const j = start.upcoming.findIndex((u) => u.day === '2026-03-08');
  assert.equal((start.upcoming[j].fireAt - start.upcoming[j - 1].fireAt) / 3_600_000, 23);
});

test('Lord Howe (30-minute DST) keeps 8:00 PM', () => {
  const p = probe('Australia/Lord_Howe', 2026, 10, 8); // DST starts 4 Oct 2026
  assert.ok(p.upcoming.every((u) => u.hour === 20 && u.minute === 0));
});

test('month, year and leap-day roll-over', () => {
  assert.deepEqual(probe('Asia/Kolkata', 2027, 1, 2).upcoming.map((u) => u.day), ['2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01']);
  assert.deepEqual(probe('Asia/Kolkata', 2028, 3, 2).upcoming.map((u) => u.day), ['2028-02-27', '2028-02-28', '2028-02-29', '2028-03-01']);
  assert.deepEqual(probe('Asia/Kolkata', 2027, 3, 2).upcoming.map((u) => u.day), ['2027-02-26', '2027-02-27', '2027-02-28', '2027-03-01']);
});

test('deadline just after midnight: the reminder window is counted in calendar days, not 96 hours', () => {
  const p = probe('Asia/Kolkata', 2026, 6, 19, 0, 30);
  assert.deepEqual(p.upcoming.map((u) => u.day), ['2026-06-15', '2026-06-16', '2026-06-17', '2026-06-18']);
});

test('startDaysBefore 0 and 30', () => {
  assert.deepEqual(probe('UTC', 2026, 6, 19, 23, 0, 0).upcoming.map((u) => u.day), ['2026-06-19']);
  assert.equal(probe('UTC', 2026, 6, 30, 23, 0, 30).upcoming.length, 31); // 30 days before + the deadline day itself
});
