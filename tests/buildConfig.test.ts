import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ROOT = join(__dirname, '..');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { buildConfig } = require(join(ROOT, 'app.config.js')) as { buildConfig: (base: unknown, env?: Record<string, string | undefined>) => any };
// eslint-disable-next-line @typescript-eslint/no-require-imports
const signing = require(join(ROOT, 'plugins/withReleaseSigning.js')) as { applyReleaseSigning: (s: string) => string; assertSigningEnv: (e: Record<string, string | undefined>) => void; REQUIRED_ENV: string[] };
const appJson = JSON.parse(readFileSync(join(ROOT, 'app.json'), 'utf8')).expo;
const TS = 'com.apple.developer.usernotifications.time-sensitive';

test('app.json carries build numbers, no cloud backup, and the encryption declaration', () => {
  assert.equal(appJson.ios.buildNumber, '1');
  assert.equal(appJson.android.versionCode, 1);
  assert.equal(appJson.android.allowBackup, false);
  assert.equal(appJson.ios.infoPlist.ITSAppUsesNonExemptEncryption, false);
  assert.ok(!('INTERNET' in (appJson.android.permissions ?? [])) && !(appJson.android.permissions ?? []).some((p: string) => /INTERNET/.test(p)));
});

test('dark splash is configured through the expo-splash-screen plugin (and the legacy top-level splash is gone)', () => {
  assert.equal(appJson.splash, undefined);
  const entry = appJson.plugins.find((p: unknown) => Array.isArray(p) && p[0] === 'expo-splash-screen');
  assert.ok(entry, 'expo-splash-screen plugin entry');
  assert.equal(entry[1].backgroundColor, '#fcf8ff');
  assert.equal(entry[1].dark.backgroundColor, '#12111a');
  assert.ok(entry[1].dark.image);
});

test('with no environment variables the config is exactly app.json', () => {
  assert.deepEqual(buildConfig(appJson, {}), appJson);
});

test('DB_IOS_BUNDLE_ID overrides the bundle id and rejects garbage', () => {
  assert.equal(buildConfig(appJson, { DB_IOS_BUNDLE_ID: 'com.example.myapp' }).ios.bundleIdentifier, 'com.example.myapp');
  assert.equal(buildConfig(appJson, {}).ios.bundleIdentifier, 'com.deadlinebuddy.app');
  assert.throws(() => buildConfig(appJson, { DB_IOS_BUNDLE_ID: 'not a bundle id' }), /not a valid bundle identifier/);
});

test('time-sensitive entitlement only with DB_IOS_TIME_SENSITIVE=1', () => {
  assert.equal(buildConfig(appJson, {}).ios.entitlements, undefined);
  assert.equal(buildConfig(appJson, { DB_IOS_TIME_SENSITIVE: '0' }).ios.entitlements, undefined);
  assert.equal(buildConfig(appJson, { DB_IOS_TIME_SENSITIVE: '1' }).ios.entitlements[TS], true);
});

test('INTERNET is blocked in release builds only; the signing plugin is added locally but not on EAS', () => {
  const dev = buildConfig(appJson, {});
  assert.equal(dev.android.blockedPermissions, undefined);
  assert.ok(!dev.plugins.includes('./plugins/withReleaseSigning'));
  const rel = buildConfig(appJson, { DB_RELEASE: '1' });
  assert.deepEqual(rel.android.blockedPermissions, ['android.permission.INTERNET', 'android.permission.SYSTEM_ALERT_WINDOW']);
  assert.ok(rel.plugins.includes('./plugins/withReleaseSigning'));
  const eas = buildConfig(appJson, { DB_RELEASE: '1', EAS_BUILD: 'true' });
  assert.deepEqual(eas.android.blockedPermissions, ['android.permission.INTERNET', 'android.permission.SYSTEM_ALERT_WINDOW']);
  assert.ok(!eas.plugins.includes('./plugins/withReleaseSigning'));
});

test('buildConfig never mutates its input', () => {
  const before = JSON.stringify(appJson);
  buildConfig(appJson, { DB_RELEASE: '1', DB_IOS_TIME_SENSITIVE: '1', DB_IOS_BUNDLE_ID: 'com.a.b' });
  assert.equal(JSON.stringify(appJson), before);
});

test('release signing: fails when any credential is missing, relative, or points at nothing', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ks-'));
  const ks = join(dir, 'x.keystore');
  writeFileSync(ks, 'x');
  const ok = { DB_KEYSTORE_PATH: ks, DB_KEYSTORE_PASSWORD: 'p', DB_KEY_ALIAS: 'a', DB_KEY_PASSWORD: 'p' };
  assert.doesNotThrow(() => signing.assertSigningEnv(ok));
  for (const k of signing.REQUIRED_ENV) assert.throws(() => signing.assertSigningEnv({ ...ok, [k]: '' }), new RegExp(k));
  assert.throws(() => signing.assertSigningEnv({ ...ok, DB_KEYSTORE_PATH: 'relative.keystore' }), /absolute/);
  assert.throws(() => signing.assertSigningEnv({ ...ok, DB_KEYSTORE_PATH: join(dir, 'missing.keystore') }), /does not exist/);
});

test('release signing: build.gradle patch adds a release config from env, uses it, keeps debug, and is idempotent', () => {
  const src = readFileSync(join(__dirname, 'fixtures/expo-app-build.gradle'), 'utf8');
  const out = signing.applyReleaseSigning(src);
  assert.match(out, /signingConfigs \{\s+release \{[\s\S]*System\.getenv\('DB_KEYSTORE_PASSWORD'\)/);
  assert.match(out, /release \{\s+\/\/ Caution[\s\S]*?signingConfig signingConfigs\.release/);
  assert.match(out, /debug \{\s+signingConfig signingConfigs\.debug/); // the debug build type still uses the debug key
  assert.equal(out.match(/signingConfig signingConfigs\.debug/g)!.length, 1);
  assert.match(out, /throw new GradleException/);
  assert.ok(!/storePassword\s+['"]/.test(out.split('release {')[1].split('}')[0]), 'no literal password in the release config');
  assert.equal(signing.applyReleaseSigning(out), out);
});

test('release signing: refuses to half-patch an unexpected build.gradle', () => {
  assert.throws(() => signing.applyReleaseSigning('android { }'), /signingConfigs/);
  assert.throws(() => signing.applyReleaseSigning('android { signingConfigs { debug { } } buildTypes { release { minifyEnabled true } } }'), /nothing to replace/);
});

test('eas.json: android preview builds an APK, iOS profile is internal (not simulator); both are release builds', () => {
  const eas = JSON.parse(readFileSync(join(ROOT, 'eas.json'), 'utf8'));
  assert.equal(eas.build['android-preview'].android.buildType, 'apk');
  assert.equal(eas.build['android-preview'].distribution, 'internal');
  assert.equal(eas.build['ios-internal'].distribution, 'internal');
  assert.equal(eas.build['ios-internal'].ios.simulator, false);
  for (const p of Object.values<any>(eas.build)) assert.equal(p.env.DB_RELEASE, '1');
});
