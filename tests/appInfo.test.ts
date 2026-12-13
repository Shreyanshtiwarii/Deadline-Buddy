import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildNumber, versionLabel } from '@/utils/appInfo';

test('build number prefers the native value, then iOS buildNumber / Android versionCode', () => {
  assert.equal(buildNumber('ios', { nativeBuildVersion: '7', expoConfig: { ios: { buildNumber: '1' } } }), '7');
  assert.equal(buildNumber('ios', { nativeBuildVersion: null, expoConfig: { ios: { buildNumber: '1' } } }), '1');
  assert.equal(buildNumber('android', { expoConfig: { android: { versionCode: 12 } } }), '12');
  assert.equal(buildNumber('web', { expoConfig: { ios: { buildNumber: '1' } } }), null);
});

test('version label never shows a made-up build number', () => {
  assert.equal(versionLabel('android', { expoConfig: { version: '1.0.0', android: { versionCode: 1 } } }), 'v1.0.0 (build 1)');
  assert.equal(versionLabel('web', { expoConfig: { version: '1.0.0' } }), 'v1.0.0');
  assert.equal(versionLabel('ios', {}), 'v1.0.0');
});
