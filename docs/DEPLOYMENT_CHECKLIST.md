# Deployment checklist (Deadline Buddy, offline-only)

Tick everything before you hand a build to anyone. "Machine" = your computer, "Device" = a real phone.

## 1. Repository (machine)
- [ ] `npm ci` completes with no errors
- [ ] `npm test` passes (152 tests at the Phase 4B handoff; the number only goes up)
- [ ] `npx tsc --noEmit` is clean
- [ ] `npm run test:offline` passes (Linux)
- [ ] `DB_RELEASE=1 npx expo prebuild --platform android --no-install` succeeds (set the four `DB_KEY*` variables first) and
      `android/app/build.gradle` has a `release` signing config reading `System.getenv`, and the release build type uses it
- [ ] `npx expo prebuild --platform ios --no-install` succeeds; `ios/*/Info.plist` has `ITSAppUsesNonExemptEncryption = false`
- [ ] `git status` shows no `.signing/`, `*.keystore`, `*.apk`, `*.ipa`, `android/`, `ios/`
- [ ] `expo.version`, `ios.buildNumber` and `android.versionCode` bumped in `app.json` for this build
- [ ] `EXPO_PUBLIC_SEED_DEMO_DATA` is **not** set (a real install starts empty)

## 2. Android build (machine)
- [ ] `.signing/` is backed up outside the repo
- [ ] `scripts/build-android-apk.sh` finishes; signature check printed a certificate
- [ ] "the APK does not request android.permission.INTERNET" was printed (or `aapt2 dump permissions` run by hand)
- [ ] APK size is sane (tens of MB, not hundreds)

## 3. Android device
- [ ] Installs; launches to the empty welcome dashboard (fresh install)
- [ ] Settings > About shows `v1.0.0 (build N)` with the right N
- [ ] Add an assignment due in ~3 minutes with a reminder; grant notifications, exact alarms, full-screen, battery exemption
      (Settings > Alarm Reliability shows all green)
- [ ] The alarm rings at the due time with the screen off, keeps beeping until STOP; STOP silences only today
- [ ] Reboot the phone: the alarm for tomorrow is still armed (check Alarm Reliability)
- [ ] Airplane mode on: everything still works
- [ ] Backup: Settings > Backup Data opens the share sheet; save the JSON somewhere
- [ ] Restore: delete an assignment, restore the file, the assignment is back; "Undo last restore" appears and works
- [ ] Restore a damaged file (edit a few characters): refused with a clear message, data unchanged
- [ ] OS Reduce Motion on: no entrance animation, status dots do not pulse
- [ ] Dark theme + dark system setting: text readable everywhere; dark splash on cold start
- [ ] Android settings > Apps > Deadline Buddy > Permissions: no network/"Internet" permission listed

## 4. iOS build (Mac)
- [ ] `DB_IOS_BUNDLE_ID` is unique to you and the same as last time (else a second, empty app is installed)
- [ ] `scripts/build-ios-device.sh` finishes and produces `build/ipa/*.ipa`
- [ ] Free Apple ID: note the install date; it must be reinstalled within 7 days
- [ ] Time Sensitive only if you have a paid account and set `DB_IOS_TIME_SENSITIVE=1`

## 5. iOS device
- [ ] Developer Mode on; developer certificate trusted (Settings > General > VPN & Device Management)
- [ ] Launches to the empty welcome dashboard; version/build shown in Settings > About
- [ ] Notification permission prompt appears when asked; a reminder due in ~3 minutes is delivered (sound plays once, up to 30 s)
- [ ] Mark Done / Snooze notification actions work with the app closed
- [ ] Backup via the share sheet ("Save to Files"), then restore from Files
- [ ] Reduce Motion on: no entrance animation, dots static
- [ ] Airplane mode on: everything still works

## 6. Before sharing with others
- [ ] Tell users: data lives only on the device; there is no cloud backup (Android auto-backup is disabled on purpose); make
      a Backup in the app before changing phones, uninstalling or after long gaps
- [ ] Tell iOS free-account users about the 7-day expiry
- [ ] Keep the keystore. Keep the bundle id. Increase the build number every time.
