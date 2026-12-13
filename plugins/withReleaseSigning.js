/**
 * Expo config plugin: signs the Android *release* build with a keystore taken from the environment.
 * Nothing secret is written into the repo or the generated android/ folder: build.gradle only reads
 * System.getenv(...) when Gradle runs.
 *
 *   DB_KEYSTORE_PATH       absolute path to the .keystore / .jks file
 *   DB_KEYSTORE_PASSWORD   keystore password
 *   DB_KEY_ALIAS           key alias inside the keystore
 *   DB_KEY_PASSWORD        key password (for PKCS12 keystores it must equal the keystore password)
 *
 * The build FAILS (at prebuild and again in Gradle) if any is missing, so a release APK is never
 * silently signed with the debug key. app.config.js only adds this plugin when DB_RELEASE=1 (and not on EAS).
 */
const fs = require('node:fs');
const path = require('node:path');

const REQUIRED_ENV = ['DB_KEYSTORE_PATH', 'DB_KEYSTORE_PASSWORD', 'DB_KEY_ALIAS', 'DB_KEY_PASSWORD'];
const MARKER = '// [withReleaseSigning]';

/** Throws a readable error naming every missing variable / unusable keystore path. */
function assertSigningEnv(env = process.env) {
  const missing = REQUIRED_ENV.filter((k) => !env[k]);
  if (missing.length) {
    throw new Error(`Android release signing is not configured. Missing environment variables: ${missing.join(', ')}. Use scripts/build-android-apk.sh, or export them yourself (see docs/PHASE4B_RELEASE.md).`);
  }
  if (!path.isAbsolute(env.DB_KEYSTORE_PATH)) throw new Error(`DB_KEYSTORE_PATH must be an absolute path (got "${env.DB_KEYSTORE_PATH}").`);
  if (!fs.existsSync(env.DB_KEYSTORE_PATH)) throw new Error(`DB_KEYSTORE_PATH does not exist: ${env.DB_KEYSTORE_PATH}`);
}

const SIGNING_CONFIG = `
        release {
            ${MARKER} values come from the environment, never from the repo
            storeFile System.getenv('DB_KEYSTORE_PATH') ? file(System.getenv('DB_KEYSTORE_PATH')) : null
            storePassword System.getenv('DB_KEYSTORE_PASSWORD')
            keyAlias System.getenv('DB_KEY_ALIAS')
            keyPassword System.getenv('DB_KEY_PASSWORD')
        }`;

const GUARD = `
${MARKER} refuse to build a release without real signing credentials (never fall back to the debug key)
if (gradle.startParameter.taskNames.any { it.toLowerCase().contains('release') }) {
    def dbMissing = ['DB_KEYSTORE_PATH', 'DB_KEYSTORE_PASSWORD', 'DB_KEY_ALIAS', 'DB_KEY_PASSWORD'].findAll { !System.getenv(it) }
    if (dbMissing) {
        throw new GradleException("Release signing is not configured. Missing environment variables: \${dbMissing.join(', ')}")
    }
    if (!file(System.getenv('DB_KEYSTORE_PATH')).exists()) {
        throw new GradleException("DB_KEYSTORE_PATH does not exist: \${System.getenv('DB_KEYSTORE_PATH')}")
    }
}
`;

/**
 * Pure text transform of android/app/build.gradle (exported for tests).
 * Throws if the generated file does not have the expected shape, rather than producing a half-patched build.
 */
function applyReleaseSigning(gradle) {
  if (gradle.includes(MARKER)) return gradle; // already patched (prebuild without --clean)

  const sc = /signingConfigs\s*\{/.exec(gradle);
  if (!sc) throw new Error('withReleaseSigning: could not find a "signingConfigs {" block in android/app/build.gradle (Expo template changed?).');
  let out = gradle.slice(0, sc.index + sc[0].length) + SIGNING_CONFIG + gradle.slice(sc.index + sc[0].length);

  const bt = /buildTypes\s*\{/.exec(out);
  const rel = bt && /\brelease\s*\{/.exec(out.slice(bt.index));
  if (!bt || !rel) throw new Error('withReleaseSigning: could not find the release block inside "buildTypes {" in android/app/build.gradle.');
  const from = bt.index + rel.index + rel[0].length;
  const use = /signingConfig\s+signingConfigs\.debug/.exec(out.slice(from));
  if (!use) throw new Error('withReleaseSigning: the release buildType does not use signingConfigs.debug, so there is nothing to replace (Expo template changed?).');
  out = out.slice(0, from + use.index) + 'signingConfig signingConfigs.release' + out.slice(from + use.index + use[0].length);

  return out.replace(/\s*$/, '\n') + GUARD;
}

function withReleaseSigning(config) {
  const { withAppBuildGradle } = require('expo/config-plugins'); // lazy: keeps the helpers above testable without Expo installed
  return withAppBuildGradle(config, (mod) => {
    // Runs only while generating the Android project, so an iOS-only prebuild never needs the keystore variables.
    assertSigningEnv(process.env);
    if (mod.modResults.language !== 'groovy') throw new Error('withReleaseSigning: expected a Groovy build.gradle.');
    mod.modResults.contents = applyReleaseSigning(mod.modResults.contents);
    return mod;
  });
}

module.exports = withReleaseSigning;
module.exports.applyReleaseSigning = applyReleaseSigning;
module.exports.assertSigningEnv = assertSigningEnv;
module.exports.REQUIRED_ENV = REQUIRED_ENV;
