import test from 'node:test';
import assert from 'node:assert/strict';
import { nextVersion } from '../scripts/bump-version.js';

test('nextVersion bumps patch, minor and major', () => {
  assert.equal(nextVersion('1.0.0', 'patch'), '1.0.1');
  assert.equal(nextVersion('1.4.9', 'minor'), '1.5.0');
  assert.equal(nextVersion('1.4.9', 'major'), '2.0.0');
});

test('nextVersion accepts an exact version and rejects garbage', () => {
  assert.equal(nextVersion('1.0.0', '2.3.4'), '2.3.4');
  assert.throws(() => nextVersion('1.0.0', 'banana'));
  assert.throws(() => nextVersion('1.0', 'patch'));
});
