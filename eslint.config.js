// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'android/*', 'ios/*', '.expo/*', 'node_modules/*', 'website/*'],
  },
  {
    // These tests pin process.env.TZ on line 1, before the modules under test are imported, on purpose.
    files: ['tests/**/*.ts'],
    rules: { 'import/first': 'off' },
  },
]);
