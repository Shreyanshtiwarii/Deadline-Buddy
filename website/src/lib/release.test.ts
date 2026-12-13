import test from 'node:test';
import assert from 'node:assert/strict';
import {
  fetchLatestRelease,
  formatSizeMb,
  formatVersionLine,
  isValidRepo,
  parseRelease,
} from './release';

const good = {
  tag_name: 'v1.2.3',
  published_at: '2026-12-20T10:00:00Z',
  draft: false,
  prerelease: false,
  assets: [
    { name: 'notes.txt', size: 10 },
    { name: 'DeadlineBuddy.apk', size: 50 * 1024 * 1024 },
  ],
};

test('parseRelease reads version, apk size and date', () => {
  assert.deepEqual(parseRelease(good), {
    version: '1.2.3',
    sizeBytes: 50 * 1024 * 1024,
    publishedAt: '2026-12-20T10:00:00Z',
  });
});

test('parseRelease rejects drafts, prereleases and malformed payloads', () => {
  assert.equal(parseRelease({ ...good, draft: true }), null);
  assert.equal(parseRelease({ ...good, prerelease: true }), null);
  assert.equal(parseRelease({ ...good, tag_name: 'latest' }), null);
  assert.equal(parseRelease({ ...good, tag_name: 5 }), null);
  assert.equal(parseRelease(null), null);
  assert.equal(parseRelease('x'), null);
});

test('parseRelease tolerates a release without an apk asset', () => {
  assert.equal(parseRelease({ tag_name: '1.0.0', assets: [] })?.sizeBytes, null);
  assert.equal(parseRelease({ tag_name: '1.0.0' })?.sizeBytes, null);
});

test('isValidRepo accepts owner/repo only', () => {
  assert.equal(isValidRepo('adityatiwari12/deadline-buddy'), true);
  assert.equal(isValidRepo('https://github.com/a/b'), false);
  assert.equal(isValidRepo('a/b/c'), false);
  assert.equal(isValidRepo(''), false);
  assert.equal(isValidRepo(undefined), false);
});

test('formatters fall back cleanly', () => {
  assert.equal(formatSizeMb(null), null);
  assert.equal(formatSizeMb(50 * 1024 * 1024), '50.0 MB');
  assert.equal(formatVersionLine(null), 'v1.0.0 · Android 7+ · Free');
  assert.equal(
    formatVersionLine({ version: '1.2.3', sizeBytes: 50 * 1024 * 1024, publishedAt: null }),
    'v1.2.3 · Android 7+ · 50.0 MB · Free',
  );
});

test('fetchLatestRelease never throws and skips the network for a bad repo', async () => {
  let called = false;
  const spy = (async () => {
    called = true;
    return new Response('{}');
  }) as typeof fetch;
  assert.equal(await fetchLatestRelease('nope', spy), null);
  assert.equal(called, false);

  const boom = (async () => {
    throw new Error('offline');
  }) as typeof fetch;
  assert.equal(await fetchLatestRelease('a/b', boom), null);

  const ok = (async () => new Response(JSON.stringify(good), { status: 200 })) as typeof fetch;
  assert.equal((await fetchLatestRelease('a/b', ok))?.version, '1.2.3');

  const notFound = (async () => new Response('{}', { status: 404 })) as typeof fetch;
  assert.equal(await fetchLatestRelease('a/b', notFound), null);
});
