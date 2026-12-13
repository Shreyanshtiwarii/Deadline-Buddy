/**
 * Dynamic Expo config. app.json stays the single static source of truth; this file only layers
 * build-time switches on top of it (all read from the environment, nothing secret lives here):
 *
 *   DB_IOS_BUNDLE_ID=com.you.deadlinebuddy   override the iOS bundle id (free Apple IDs need a globally unique one)
 *   DB_IOS_TIME_SENSITIVE=1                  add the Time Sensitive Notifications entitlement (needs a paid developer account)
 *   DB_RELEASE=1                             release build: block INTERNET + SYSTEM_ALERT_WINDOW, and sign the APK with the
 *                                            DB_KEYSTORE_* variables (see plugins/withReleaseSigning.js; skipped on EAS, which signs itself)
 *
 * Without any variable the result is exactly app.json, so `expo start` / dev builds are unchanged.
 */
const appJson = require('./app.json');

const TIME_SENSITIVE_ENTITLEMENT = 'com.apple.developer.usernotifications.time-sensitive';
const INTERNET = 'android.permission.INTERNET';
// Added by the React Native template for the dev-menu overlay only; a release build has no use for "display over other apps".
const SYSTEM_ALERT_WINDOW = 'android.permission.SYSTEM_ALERT_WINDOW';
const BUNDLE_ID = /^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/;

function buildConfig(base, env = process.env) {
  const config = JSON.parse(JSON.stringify(base));
  config.ios = { ...config.ios };
  config.android = { ...config.android };
  config.plugins = [...(config.plugins ?? [])];

  if (env.DB_IOS_BUNDLE_ID) {
    if (!BUNDLE_ID.test(env.DB_IOS_BUNDLE_ID)) {
      throw new Error(`DB_IOS_BUNDLE_ID "${env.DB_IOS_BUNDLE_ID}" is not a valid bundle identifier (use reverse-DNS, e.g. com.yourname.deadlinebuddy).`);
    }
    config.ios.bundleIdentifier = env.DB_IOS_BUNDLE_ID;
  }

  if (env.DB_IOS_TIME_SENSITIVE === '1') {
    config.ios.entitlements = { ...config.ios.entitlements, [TIME_SENSITIVE_ENTITLEMENT]: true };
  }

  if (env.DB_RELEASE === '1') {
    // Dev builds need INTERNET so the device can reach Metro; a release build has no reason to have it.
    config.android.blockedPermissions = [...new Set([...(config.android.blockedPermissions ?? []), INTERNET, SYSTEM_ALERT_WINDOW])];
    // On EAS the credentials are managed by EAS, so our local-keystore plugin must not run there.
    if (!env.EAS_BUILD) config.plugins.push('./plugins/withReleaseSigning');
  }

  return config;
}

module.exports = () => buildConfig(appJson.expo);
module.exports.buildConfig = buildConfig;
