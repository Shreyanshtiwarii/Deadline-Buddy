# Phase 4B: backup / restore, polish and release builds

This is the exact procedure for turning the repository into an app on a real phone. Read
[What is verified and what is not](#what-is-verified-and-what-is-not) first.

## What Phase 4B adds

| Area | Result |
|---|---|
| Backup / restore | Settings > Local Data: export all data as a JSON file (system share sheet), restore from a file with validation, checksum, confirmation, a private safety copy and a 24 h "Undo last restore". Code: `src/backup/*`, `src/services/backupService.ts`, `src/components/BackupPanel.tsx`. |
| First run | A fresh install is **empty** (demo data is off by default). The dashboard shows a welcome card with "Add your first assignment" and "Restore from a backup". Set `EXPO_PUBLIC_SEED_DEMO_DATA=true` before `expo start` / the build to get the demo dataset for screenshots or QA. |
| Pacing insight | The dashboard card is computed: the share of completed tasks finished on or before their due time. Hidden until there is a completed task with a recorded completion time. |
| Motion | `Fade` entrance for list cards and empty states; `PulseDot` and `Fade` do nothing when the OS "reduce motion" setting is on. |
| Errors | `ErrorBoundary` export in `app/_layout.tsx` (expo-router renders it if a screen throws; stored data is not touched). |
| Themes | Every text/surface pair in `src/theme/colors.ts` is tested for WCAG AA (4.5:1) in light and dark (`tests/theme.test.ts`). Fixed: dark `primaryAccent`, `error`, `onError`, `tertiaryContainer`, `outline`; light `outline`. Dark splash screen via the `expo-splash-screen` plugin. |
| Offline | `tests/offline.test.ts` also checks that nothing in `app/` or `src/` references `fetch`, `XMLHttpRequest`, WebSocket etc. or contains a URL, and that release builds block `android.permission.INTERNET`. `android.allowBackup=false`, `ITSAppUsesNonExemptEncryption=false`. |
| Build tooling | `app.config.js`, `plugins/withReleaseSigning.js`, `eas.json`, `scripts/build-android-apk.sh`, `scripts/build-ios-device.sh`. |

Note on `allowBackup=false`: Android's automatic cloud/device-transfer backup is off, so data is **not** copied to a new phone
automatically. The in-app JSON backup is the way to move data. Tell users to make one before changing phones.

## Prerequisites

* Node 22+ and `npm ci` (needs the npm registry once).
* **Android APK:** JDK 17, Android SDK (set `ANDROID_HOME`), USB debugging on the phone (or any way to copy the APK to it).
* **iOS device:** a Mac with Xcode 15+, CocoaPods, an Apple ID signed in under Xcode > Settings > Accounts, an iPhone with
  Developer Mode on (Settings > Privacy & Security > Developer Mode).

```bash
npm ci
npm test              # all suites must pass
npx tsc --noEmit      # must be clean
```

## Configuration switches (all optional)

| Variable | Effect |
|---|---|
| `DB_RELEASE=1` | Release build: blocks `android.permission.INTERNET`, and (outside EAS) applies `plugins/withReleaseSigning.js`. Set by both scripts and by `eas.json`. |
| `DB_KEYSTORE_PATH`, `DB_KEYSTORE_PASSWORD`, `DB_KEY_ALIAS`, `DB_KEY_PASSWORD` | Android release signing. **All four required** when `DB_RELEASE=1`; the build fails (at prebuild and again in Gradle) if one is missing, so a release is never signed with the debug key. Path must be absolute. |
| `DB_IOS_BUNDLE_ID` | Overrides `com.deadlinebuddy.app` (see the free Apple ID section). |
| `DB_IOS_TIME_SENSITIVE=1` | Adds the `com.apple.developer.usernotifications.time-sensitive` entitlement. Paid developer account only. |
| `DB_TEAM_ID`, `DB_DEVICE`, `DB_SKIP_INSTALL` | Used by `scripts/build-ios-device.sh` only. |
| `EXPO_PUBLIC_SEED_DEMO_DATA=true` | Seeds the demo assignments on first launch. Default: empty app. |

With no variables, `app.config.js` returns exactly `app.json`, so `npx expo start` and development builds behave as before.
Version numbers live in `app.json`: `expo.version` ("1.0.0"), `ios.buildNumber` ("1") and `android.versionCode` (1).
**Increase `versionCode` / `buildNumber` for every build you install over an older one** (Android refuses to install a lower or
equal versionCode over an existing install). Settings > About shows the real build number.

## Android: signed APK built on your machine

```bash
npm ci
export ANDROID_HOME="$HOME/Android/Sdk"      # or wherever the SDK is
scripts/build-android-apk.sh
```

The script: checks the tools, creates `.signing/deadline-buddy-release.keystore` and `.signing/keystore.env` on the first run
(random password, `chmod 600`), then runs

```bash
DB_RELEASE=1 npx expo prebuild --platform android --clean --no-install
cd android && ./gradlew assembleRelease
```

and copies the result to `dist/DeadlineBuddy-<version>-<versionCode>.apk`. If `apksigner` and `aapt2` are found in the SDK
build-tools it also verifies the signature and fails if the APK still requests `INTERNET`.

**Back up `.signing/`** (keystore and passwords) somewhere safe and private, and never commit it (it is in `.gitignore`).
If you lose it you can never update an installed copy: Android will insist on an uninstall, which deletes the app's data.
To use a keystore you already have, export the four `DB_KEY*` variables before running the script.

Manual equivalent with your own keystore:

```bash
export DB_RELEASE=1 DB_KEYSTORE_PATH=/abs/path/my.keystore DB_KEYSTORE_PASSWORD=... DB_KEY_ALIAS=... DB_KEY_PASSWORD=...
npx expo prebuild --platform android --clean --no-install
(cd android && ./gradlew assembleRelease)
```

### Installing the APK

* USB: enable Developer options > USB debugging, then `adb install -r dist/DeadlineBuddy-1.0.0-1.apk`
  (`-r` keeps the app's data when updating a copy signed with the same key; the new versionCode must be higher).
* Sideload without a PC: copy the file to the phone, open it from the Files app, allow "Install unknown apps" for that app when
  asked, and confirm. Play Protect may show a "unknown developer" notice for a self-signed APK; that is expected.
* After installing, open Settings > Alarm Reliability and grant: notifications, "Alarms & reminders" (exact alarms), full-screen
  alerts, and exclude the app from battery optimisation. See `docs/PHASE3_REMINDERS.md` for OEM notes.

## iOS: build and install on your own iPhone

```bash
npm ci
export DB_TEAM_ID=ABCDE12345                       # Xcode > Settings > Accounts > your team
export DB_IOS_BUNDLE_ID=com.yourname.deadlinebuddy # must be unique, see below
scripts/build-ios-device.sh              # development export (works with a free Apple ID)
scripts/build-ios-device.sh ad-hoc       # paid account + registered device UDID
```

The script runs `DB_RELEASE=1 npx expo prebuild --platform ios --clean` (this also runs `pod install`), then
`xcodebuild archive` and `xcodebuild -exportArchive` with `scripts/ios/ExportOptions-<mode>.plist` (your team id is substituted
into a temporary copy under `build/`), and finally installs `build/ipa/*.ipa` with
`xcrun devicectl device install app --device <id> <ipa>`. Set `DB_DEVICE` to pick a device (see `xcrun devicectl list devices`),
or `DB_SKIP_INSTALL=1` to stop after the `.ipa`.

First launch: Settings > General > VPN & Device Management > trust your developer certificate.

### Free Apple ID limits

* A free "Personal Team" signs apps that **stop launching after 7 days**. Re-run the script (or press Run in Xcode) to
  reinstall; the app's data survives a reinstall of the same bundle id *unless you delete the app first*. Make a Backup in the
  app before deleting or after a long gap.
* At most 3 apps per device and a limited number of new App IDs per week per Apple ID.
* No Time Sensitive notifications: leave `DB_IOS_TIME_SENSITIVE` unset (the entitlement cannot be signed). Reminders still
  work; they just cannot break through Focus modes.
* No TestFlight / ad-hoc distribution. That needs the paid Apple Developer Program.

### Unique bundle ID tip

Bundle ids are global per developer team. `com.deadlinebuddy.app` is not yours, so Xcode fails with "Failed to register bundle
identifier". Pick something only you would use, for example `com.<your-github-name>.deadlinebuddy`, and keep using the same one:
a different id installs as a second, separate app with its own empty database.

### Time Sensitive notifications (paid account)

`DB_IOS_TIME_SENSITIVE=1 DB_IOS_BUNDLE_ID=... DB_TEAM_ID=... scripts/build-ios-device.sh ad-hoc`. Xcode's automatic signing
enables the capability for the App ID. Then the Alarm Reliability card reports Time Sensitive as enabled once the user allows it.

## EAS (optional, needs an Expo account and network)

`eas.json` has two profiles. EAS manages signing itself, so the local keystore plugin is skipped when `EAS_BUILD` is set.

```bash
npx eas-cli build --platform android --profile android-preview   # APK
npx eas-cli build --platform ios --profile ios-internal           # needs a paid account + registered devices
```

The *app* is still fully offline: EAS is only a way to compile it.

## What is verified and what is not

Be precise about this when you report status.

| Item | Status |
|---|---|
| `npm test` | **Verified at handoff: 152 tests pass** (backup, services, migrations, reminders, offline scan, theme contrast, build config, release-signing patch). Run with `npm test`; also `npm run test:offline` on Linux. |
| `npx tsc --noEmit` | **Not run by the author of Phase 4B.** `npm ci` could not reach the registry in that environment, so React Native / Expo types were missing. Every changed `.ts` / `.tsx` file was parse-checked, and the non-UI files type-checked in isolation, but the full project check **must be run on your machine** before release. |
| `npx expo prebuild --no-install` (Android and iOS) | **Not run, same reason.** Run both: `DB_RELEASE=1 npx expo prebuild --platform android --no-install` (needs the four `DB_KEY*` variables because of the signing plugin) and `npx expo prebuild --platform ios --no-install`. `app.config.js` output is unit-tested; the Gradle patch in `plugins/withReleaseSigning.js` is tested against a fixture written from the Expo template's structure, not against the real SDK 58 output. It fails loudly (and builds nothing) if the generated `build.gradle` differs. |
| Kotlin / Swift compile | **Needs the Android SDK / Xcode.** Not compiled. |
| APK / IPA build, signing, install | **Needs a device build machine.** The keystore command in the Android script was run and works; nothing else in the scripts was executed (syntax checked with `bash -n`, plists parsed). |
| Alarms (ring, STOP, reboot restore, notification sound, Time Sensitive) | **Device only.** Behaviour is verified against executable models (see `docs/PHASE4A_TEST_REPORT.md`), not real hardware. |
| Backup / restore on a phone | The format, validation, atomic restore and rollback are tested on real SQLite. The share sheet, document picker, safety-copy file and "Undo" need a device pass (checklist). |
| UI polish (fade, reduce motion, first-run screen, dark splash) | Code only; needs eyes on a device or simulator with Reduce Motion on and off. |

## Test the phone build (quick)

Use `docs/DEPLOYMENT_CHECKLIST.md`.
