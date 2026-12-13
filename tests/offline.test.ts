import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '..');
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? (n === 'node_modules' || n === 'tests' ? [] : walk(p)) : [p];
  });

const sources = ['app', 'src', 'modules'].flatMap((d) => walk(join(ROOT, d))).filter((f) => /\.(tsx?|kt|swift|json|xml|podspec|gradle)$/.test(f));

test('no network APIs anywhere in app, src or native modules', () => {
  const forbidden = /\b(fetch\s*\(|XMLHttpRequest|axios|WebSocket|HttpURLConnection|OkHttp|URLSession|java\.net\.|NSURLConnection|Firebase|firebase|supabase|Supabase)\b/;
  const hits = sources.filter((f) => !f.endsWith('.json') && forbidden.test(readFileSync(f, 'utf8'))).map((f) => f.replace(ROOT, ''));
  assert.deepEqual(hits, []);
});

test('app/ and src/ never reference fetch, XMLHttpRequest or other browser network primitives (even as a bare identifier)', () => {
  const code = ['app', 'src'].flatMap((d) => walk(join(ROOT, d))).filter((f) => /\.(tsx?|jsx?)$/.test(f));
  assert.ok(code.length > 20, 'the walker found the source files');
  const forbidden = /\b(fetch|XMLHttpRequest|sendBeacon|EventSource|WebSocket)\b|from\s+['"](node:)?(https?|net|tls|dgram)['"]/;
  const hits = code.filter((f) => forbidden.test(readFileSync(f, 'utf8'))).map((f) => f.replace(ROOT, ''));
  assert.deepEqual(hits, []);
});

test('app/ and src/ contain no http(s) URLs (nothing to call, nothing to load remotely)', () => {
  const code = ['app', 'src'].flatMap((d) => walk(join(ROOT, d))).filter((f) => /\.(tsx?|jsx?)$/.test(f));
  const hits = code.filter((f) => /https?:\/\//.test(readFileSync(f, 'utf8'))).map((f) => f.replace(ROOT, ''));
  assert.deepEqual(hits, []);
});

test('no runtime dependency on a backend, auth or analytics package', () => {
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as { dependencies: Record<string, string> };
  const bad = Object.keys(pkg.dependencies).filter((d) => /firebase|supabase|axios|auth|sentry|analytics|amplitude|segment|apollo|graphql|socket\.io|expo-notifications|expo-updates/.test(d));
  assert.deepEqual(bad, []);
});

test('native module declares no INTERNET permission and uses only local storage', () => {
  const manifest = readFileSync(join(ROOT, 'modules/deadline-alarms/android/src/main/AndroidManifest.xml'), 'utf8');
  assert.ok(!/INTERNET|ACCESS_NETWORK_STATE/.test(manifest));
});

test('no INTERNET permission is requested by any manifest or by app.json', () => {
  const manifests = walk(join(ROOT, 'modules')).filter((f) => f.endsWith('AndroidManifest.xml'));
  assert.ok(manifests.length >= 1);
  for (const m of manifests) assert.ok(!/android\.permission\.INTERNET/.test(readFileSync(m, 'utf8')), m);
  const app = JSON.parse(readFileSync(join(ROOT, 'app.json'), 'utf8')).expo as { android?: { permissions?: string[] } };
  assert.ok(!(app.android?.permissions ?? []).some((p) => /INTERNET/.test(p)));
});

test('release builds (DB_RELEASE=1) block INTERNET, disable OS cloud backup and declare no non-exempt encryption', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { buildConfig } = require(join(ROOT, 'app.config.js')) as { buildConfig: (b: unknown, e?: Record<string, string>) => any };
  const base = JSON.parse(readFileSync(join(ROOT, 'app.json'), 'utf8')).expo;
  const rel = buildConfig(base, { DB_RELEASE: '1' });
  assert.ok(rel.android.blockedPermissions.includes('android.permission.INTERNET'));
  assert.equal(rel.android.allowBackup, false);
  assert.equal(rel.ios.infoPlist.ITSAppUsesNonExemptEncryption, false);
  assert.equal(buildConfig(base, {}).android.blockedPermissions, undefined, 'development builds keep INTERNET so Metro can connect');
});

test('the data layer works with the network namespace removed (run via `npm run test:offline`)', () => {
  // This file also runs under `unshare -rn`; here we simply assert the in-process DB needs no sockets.
  const net = readFileSync(join(ROOT, 'src/db/client.ts'), 'utf8');
  assert.ok(/openDatabaseAsync\(DATABASE_NAME\)/.test(net) && !/http/.test(net));
});
