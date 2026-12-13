#!/usr/bin/env node
/**
 * Bumps the app version in ONE step so the numbers never drift apart.
 *
 *   node scripts/bump-version.js patch      1.0.0 -> 1.0.1
 *   node scripts/bump-version.js minor      1.0.1 -> 1.1.0
 *   node scripts/bump-version.js major      1.1.0 -> 2.0.0
 *   node scripts/bump-version.js 1.4.2      set an exact version
 *
 * Updates: app.json (expo.version, android.versionCode + 1, ios.buildNumber + 1), package.json, package-lock.json.
 * android.versionCode MUST grow with every release or Android refuses to install the APK over the old one.
 */
const fs = require('node:fs');
const path = require('node:path');

const SEMVER = /^(\d+)\.(\d+)\.(\d+)$/;

function nextVersion(current, arg) {
  const m = SEMVER.exec(current);
  if (!m) throw new Error(`Current version "${current}" is not x.y.z`);
  const [major, minor, patch] = m.slice(1).map(Number);
  if (arg === 'patch') return `${major}.${minor}.${patch + 1}`;
  if (arg === 'minor') return `${major}.${minor + 1}.0`;
  if (arg === 'major') return `${major + 1}.0.0`;
  if (SEMVER.test(arg)) return arg;
  throw new Error('Argument must be patch, minor, major or an exact x.y.z version');
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function writeJson(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
}

function main() {
  const root = path.resolve(__dirname, '..');
  const arg = process.argv[2];
  if (!arg) {
    console.error('usage: node scripts/bump-version.js <patch|minor|major|x.y.z>');
    process.exit(1);
  }

  const appPath = path.join(root, 'app.json');
  const app = readJson(appPath);
  const expo = app.expo;
  const oldVersion = expo.version;
  const version = nextVersion(oldVersion, arg);
  if (version === oldVersion) throw new Error(`Version is already ${version}`);

  const oldCode = expo.android?.versionCode ?? 1;
  const oldBuild = Number(expo.ios?.buildNumber ?? '1');
  expo.version = version;
  expo.android = { ...expo.android, versionCode: oldCode + 1 };
  expo.ios = { ...expo.ios, buildNumber: String(oldBuild + 1) };
  writeJson(appPath, app);

  const pkgPath = path.join(root, 'package.json');
  const pkg = readJson(pkgPath);
  pkg.version = version;
  writeJson(pkgPath, pkg);

  const lockPath = path.join(root, 'package-lock.json');
  if (fs.existsSync(lockPath)) {
    const lock = readJson(lockPath);
    lock.version = version;
    if (lock.packages && lock.packages['']) lock.packages[''].version = version;
    writeJson(lockPath, lock);
  }

  console.log(`Version ${oldVersion} -> ${version}`);
  console.log(`android.versionCode ${oldCode} -> ${oldCode + 1}, ios.buildNumber ${oldBuild} -> ${oldBuild + 1}`);
  console.log('\nNext:');
  console.log('  git add -A && git commit -m "Release v' + version + '"');
  console.log('  git tag v' + version + ' && git push && git push origin v' + version);
  console.log('  (GitHub Actions then builds the signed APK and publishes the Release. See docs/WEBSITE_PUBLISH.md)');
}

module.exports = { nextVersion };

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error('error: ' + error.message);
    process.exit(1);
  }
}
