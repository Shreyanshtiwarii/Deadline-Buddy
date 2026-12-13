import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DOUBLE_COUNT_WINDOW_MS,
  DEFAULT_APK_URL,
  formatDownloadLabel,
  getApkUrl,
  shouldCountDownload,
} from './downloadLogic';

test('shouldCountDownload allows first confirmation when no previous timestamp exists', () => {
  assert.equal(shouldCountDownload(null, 1_000_000), true);
});

test('shouldCountDownload blocks repeated confirms inside the 10-second window', () => {
  const first = 50_000;
  assert.equal(shouldCountDownload(first, first + 1), false);
  assert.equal(shouldCountDownload(first, first + 5_000), false);
  assert.equal(shouldCountDownload(first, first + DOUBLE_COUNT_WINDOW_MS - 1), false);
});

test('shouldCountDownload allows counting again once 10 seconds have elapsed', () => {
  const first = 50_000;
  assert.equal(shouldCountDownload(first, first + DOUBLE_COUNT_WINDOW_MS), true);
  assert.equal(shouldCountDownload(first, first + DOUBLE_COUNT_WINDOW_MS + 2500), true);
});

test('getApkUrl trims configured env URL and falls back safely when empty', () => {
  assert.equal(
    getApkUrl('  https://example.com/DeadlineBuddy.apk  '),
    'https://example.com/DeadlineBuddy.apk',
  );
  assert.equal(getApkUrl(''), DEFAULT_APK_URL);
  assert.equal(getApkUrl(undefined), DEFAULT_APK_URL);
});

test('formatDownloadLabel handles singular, plural, large numbers, and negative guards', () => {
  assert.equal(formatDownloadLabel(0), '0 downloads');
  assert.equal(formatDownloadLabel(1), '1 download');
  assert.equal(formatDownloadLabel(1248), '1,248 downloads');
  assert.equal(formatDownloadLabel(-5), '0 downloads');
});

test('getApkUrl derives the GitHub latest-release link from VITE_GITHUB_REPO when no URL is set', () => {
  assert.equal(
    getApkUrl('', 'me/deadline-buddy'),
    'https://github.com/me/deadline-buddy/releases/latest/download/DeadlineBuddy.apk',
  );
  assert.equal(getApkUrl('https://x.com/a.apk', 'me/deadline-buddy'), 'https://x.com/a.apk');
  assert.equal(getApkUrl(undefined, 'bad repo'), DEFAULT_APK_URL);
});
