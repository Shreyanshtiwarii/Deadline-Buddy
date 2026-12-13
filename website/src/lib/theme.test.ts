import test from 'node:test';
import assert from 'node:assert/strict';
import {
  THEME_STORAGE_KEY,
  cycleTheme,
  isValidThemePreference,
  readStoredTheme,
  resolveTheme,
} from './theme';

test('resolveTheme respects explicit light and dark overrides regardless of system', () => {
  assert.equal(resolveTheme('light', true), 'light');
  assert.equal(resolveTheme('light', false), 'light');
  assert.equal(resolveTheme('dark', false), 'dark');
  assert.equal(resolveTheme('dark', true), 'dark');
});

test('resolveTheme delegates to system preference when set to system', () => {
  assert.equal(resolveTheme('system', true), 'dark');
  assert.equal(resolveTheme('system', false), 'light');
});

test('cycleTheme rotates system -> light -> dark -> system', () => {
  assert.equal(cycleTheme('system'), 'light');
  assert.equal(cycleTheme('light'), 'dark');
  assert.equal(cycleTheme('dark'), 'system');
});

test('readStoredTheme validates stored values and falls back to system', () => {
  const validMock = { getItem: (k: string) => (k === THEME_STORAGE_KEY ? 'dark' : null) };
  const invalidMock = { getItem: () => 'sepia' };
  const emptyMock = { getItem: () => null };

  assert.equal(readStoredTheme(validMock), 'dark');
  assert.equal(readStoredTheme(invalidMock), 'system');
  assert.equal(readStoredTheme(emptyMock), 'system');
  assert.equal(isValidThemePreference('light'), true);
  assert.equal(isValidThemePreference('neon'), false);
});
