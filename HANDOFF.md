# Handoff (alert time feature, 2026-12-11)

New: Settings > **Alert Time** lets the user choose the daily alarm time instead of the fixed 8:00 PM.
- Saved in the `settings` table (`reminder_hour` / `reminder_minute`); new assignments start on it.
- `SettingsService.setDefaultReminderTime` saves it and, in one transaction, moves every pending assignment that was on the
  old default time (custom per-assignment times and finished assignments are left alone). The store does the same change
  optimistically (`retimeDefaultReminders`), so the ReminderBridge reconciles and native re-arms the alarms. No Kotlin /
  Swift change was needed: slot ids are per day, and both native `replaceSchedule` implementations replace a slot whose
  time changed.
- Files: src/domain/assignmentRules.ts, src/services/settingsService.ts, src/store/AppStore.tsx, app/(tabs)/settings.tsx,
  tests/alertTime.test.ts (10 new tests), README.
- Verified here: `npm run check` (tsc 0 errors, eslint clean, 162/162 tests), `npx expo export` for android + ios.
  NOT verified: running on a device (APK / Xcode builds still have to run on your machine).

---

# Handoff (verification pass, 2026-12-11)

Verified on Linux (Node 22, JDK 21) from a clean `npm ci`:
- `npm run typecheck` (tsc) 0 errors; `npm run lint` (eslint-config-expo, newly added) 0 errors / 0 warnings; `npm test` 152/152 pass.
- `npx expo export --platform android --platform ios`: both Hermes bundles build (all imports resolve on both platforms).
- `npx expo prebuild` for Android (release: INTERNET + SYSTEM_ALERT_WINDOW removed, release signingConfig patched in) and iOS
  (bundle id override, deployment target 16.4, Info.plist) generates cleanly with no warnings.
- 7 of 8 Kotlin files of `modules/deadline-alarms` compile against the Android 16 framework (Robolectric android-all) with
  androidx stubs. `DeadlineAlarmsModule.kt` was reviewed against expo-modules-core 58 sources only.

NOT verified here (no Android SDK download, no macOS): `./gradlew assembleRelease`, Swift compile, `pod install`, running on a
device. Run `scripts/build-android-apk.sh` and `scripts/build-ios-device.sh` first on a machine with the SDK / Xcode.

Changes in this pass: see the "Verification pass" list at the end of this file.

---

# Phase 4B handoff (earlier)

STATUS: all seven Phase 4B items are implemented (see README "Phase 4B" and docs/PHASE4B_RELEASE.md).

Verified: `npm test` -> 152 pass (run with the global tsx + a scratch tsconfig providing the `@/` alias, because `npm ci`
could not reach the registry in that environment).
NOT verified (run first on a normal machine): `npm ci`, `npx tsc --noEmit`, `npx expo prebuild --no-install` (android with
DB_RELEASE=1 + the four DB_KEY* vars, and ios). UI files (.tsx) were parse-checked only, never type-checked or rendered.
Needs device / Xcode / Android SDK: Kotlin + Swift compile, APK/IPA build, alarms, share sheet / file picker, visuals.

Things most likely to need a tweak when first run for real:
- plugins/withReleaseSigning.js patches android/app/build.gradle by regex; it throws (builds nothing) if the SDK 58 template differs.
- `expo-splash-screen` plugin option names (`dark.{image,backgroundColor}`, `imageWidth`) were written from the SDK 52+ API.
- `ErrorBoundaryProps` type import from expo-router, `Constants.nativeBuildVersion`.
- `xcrun devicectl device install app` with an .ipa (fallback: install the .app from the .xcarchive).

---

## Verification pass (2026-12-11): changes

- app.json: removed `android.edgeToEdgeEnabled` (SDK 58 prebuild warns: edge-to-edge is mandatory on Android 16).
- package.json: pinned `expo`, `react`, `react-dom`, `react-native`, datetimepicker, svg, web to the SDK 58 versions (a
  caret on `expo` would float to 58.1.x on a fresh install); added `lint` / `check` scripts, `eslint` 9 + `eslint-config-expo`,
  `eslint.config.js`; `android` / `ios` scripts now run development builds (the native alarm module does not exist in Expo Go).
- app/_layout.tsx: Inter loaded per weight; the package index pulled all 18 font files into the bundle (assets 9.0 MB -> 4.3 MB).
- app.config.js: release builds also block `SYSTEM_ALERT_WINDOW` (dev-menu only permission from the RN template).
- React hook correctness (eslint react-hooks errors): Animated values created with lazy `useState` instead of reading a ref
  during render; refs synced in `useLayoutEffect`; the "deleting" flag on the details screen is state (a ref change never
  re-rendered); `now` is passed in from the screen clock instead of `Date.now()` defaults in card components; validation in the
  add form uses the ticking `now`; BackupPanel sets state only after its async reads while mounted; store `retry` clears the
  error itself instead of a setState at the top of an effect.
- scripts/build-ios-device.sh: falls back to installing the signed .app from the archive if `devicectl` rejects the .ipa.
- README: current quick start and build table at the top.

## 2026-12-12: removed offline / tech wording and the mascot image
- Removed every user-facing mention of offline, SQLite, "on this device", "Zero Cloud", "100% Private" and similar from Dashboard, All Assignments, Add/Edit, Settings (header, Data & Backup, About), the app header pill, Backup panel and the error screen.
- Removed the clock mascot image (Dashboard welcome card and the "Buddy Insight" card on Add/Edit) and deleted assets/images/buddy-mascot.png.
- app.json: expo.extra.eas.projectId = 0a6d04c6-9b51-4c8b-be30-c1697d360c65.
- Verified: `npm run check` (tsc + eslint + 162 tests) passes. Not verified on a device in this sandbox.
- Add/Edit Assignment simplified: Title, Subject (still required by the database), Due date + time, Priority (Low/Medium/High), a single "Remind me" switch (uses the default reminder start/time from Settings; an existing assignment's custom times are kept), and optional Notes. Removed Countdown Velocity, T-minus, impact labels, Buddy Insight, the reminder start/time pickers and the pulse dot.
- Settings: footer line "Built with passion by Shreyansh" at the bottom of the page, under About.
- Header: profile icon (top-right, opened Settings) removed from every screen.
