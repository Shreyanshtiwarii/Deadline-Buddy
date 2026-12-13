# Deadline Buddy

An offline-first assignment deadline tracker for **Android and iOS from one codebase**: React Native 0.88, Expo SDK 58,
TypeScript, Expo Router, on-device SQLite, and a local native module (`modules/deadline-alarms`, Kotlin + Swift) for
reminders. There is no backend, login or network use by design; release Android builds do not even request INTERNET.

## Quick start

```bash
npm ci                      # Node 22+ (the tests use node:sqlite)
npm run check               # typecheck + lint + tests
npx expo run:android        # development build on an emulator / USB phone (needs the Android SDK)
npx expo run:ios            # development build on the simulator (macOS + Xcode)
npx expo start              # Metro only; Expo Go runs the app without native alarms
```

## Download website (`website/`)

The public download page lives in the same repo: `website/` (Vite + React + Tailwind, live download counter on Supabase).
It is a separate project: `cd website && npm install && npm run dev`. The app's `npm run check` ignores it.
Full publishing and update flow (APK -> GitHub Release -> Vercel with Root Directory `website` -> Supabase counter;
`node scripts/bump-version.js patch` + a `v*` tag builds and releases the next APK via GitHub Actions):
[`docs/WEBSITE_PUBLISH.md`](docs/WEBSITE_PUBLISH.md).

## Release builds

| Platform | Command | Needs |
| --- | --- | --- |
| Android APK | `scripts/build-android-apk.sh` -> `dist/DeadlineBuddy-<version>-<code>.apk` | JDK 17+, Android SDK (`ANDROID_HOME`) |
| iPhone (.ipa) | `DB_TEAM_ID=... DB_IOS_BUNDLE_ID=com.you.deadlinebuddy scripts/build-ios-device.sh` | macOS, Xcode, CocoaPods, Apple ID |
| Cloud (EAS) | `eas build -p android --profile android-preview` / `eas build -p ios --profile ios-internal` | Expo account |

Platform settings: Android package `com.deadlinebuddy.app`, minSdk 24 / target 36 (Expo SDK 58 defaults), release
signing from the `DB_KEYSTORE_*` environment variables. iOS bundle id `com.deadlinebuddy.app` (override with
`DB_IOS_BUNDLE_ID`), deployment target iOS 16.4, automatic signing with `DB_TEAM_ID`. Details: `docs/PHASE4B_RELEASE.md`.

The sections below are the phase-by-phase development history; where they disagree with the above (for example the
Phase 1 "mocked" list), the later phase wins.

# Phase 1: UI (history)

An offline-first assignment deadline tracker built with **React Native, Expo SDK 58, TypeScript and Expo Router**. Phase 1 is the complete UI running on a mock in-memory store, matching the Stitch designs in light and dark.

## Setup

```bash
npm install
npx expo start
```

Then either:

- scan the QR code with **Expo Go** on your phone (same Wi-Fi network), or
- press `a` for an Android emulator / `i` for the iOS simulator, or
- press `w` for the web build (the layout is tuned for a ~412 px wide phone viewport).

Other commands:

```bash
npm run typecheck                    # tsc --noEmit
npx expo export --platform android   # production bundle check
```

## Screens

| Route | Screen |
| --- | --- |
| `/` | Dashboard: focus banner, metrics, weekly load radar, upcoming deadlines |
| `/assignments` | All Assignments: search, filter tabs, sort sheet, complete toggle with toast |
| `/calendar` | Month grid with priority dots, day agenda, "Coming up next" |
| `/settings` | Light / Dark / System theme, reminder defaults, vibration, storage stats, clear completed |
| `/add-assignment` | Add assignment; `?id=<id>` switches it to edit mode |
| `/assignment/[id]` | Details: live countdown, subtasks, Mark Completed, Edit, Delete, "Preview alarm" |
| `/alarm` | Always-dark full-screen alarm (`fullScreenModal`); Stop, Snooze, Complete |

The app opens on the Dashboard. The four tabs use a custom `BottomNav` with a centre `AddFab`.

## Project structure

```
app/                     Expo Router routes
  _layout.tsx            Fonts, providers, status bar, root Stack
  (tabs)/                Dashboard (index), assignments, calendar, settings + tab layout
  add-assignment.tsx     Add / edit form
  assignment/[id].tsx    Details
  alarm.tsx              Alarm
src/
  theme/                 Colour tokens (light, dark, alarm), typography, ThemeProvider
  components/            Shared UI (Text, Card, badges, pills, cards, sheets, nav, toast...)
  store/AppStore.tsx     In-memory store: assignments, subjects, settings, actions
  data/mockData.ts       Mock subjects and assignments (dates are relative to "now")
  utils/                 time.ts, assignments.ts, format.ts (countdowns, grouping, reminders)
  hooks/                 useNow (ticking clock), layout metrics
assets/                  Inter + Material Symbols fonts, images
scripts/                 Icon map generator (see below)
```

Icons come from the bundled Material Symbols font. To use a new icon, add its name to `scripts/icons.txt` and run `python3 scripts/generate-icon-map.py` (needs `pip install fonttools`).

## What was mocked in Phase 1 (all replaced by Phases 2-4)

- **No database.** Data lives in React state seeded from `src/data/mockData.ts`, so everything resets when the app reloads. The "SQLite", "Encrypted" and "Offline Build" labels follow the design but there is no real storage yet.
- **No real alarms or notifications.** Reminders are only data. "Preview alarm" opens the alarm screen, and Stop / Snooze / Complete just show a toast and close it. Snooze does not reschedule anything.
- **No audio.** The sound preview button toggles its icon and shows a toast.
- **Backup / Restore** show a "Phase 2" toast.
- **Theme choice** is held in memory only and is not remembered after a restart.
- **Settings values** (reminder time, interval, vibration) are stored in the in-memory store. Haptics respect the vibration setting on devices that support them.
- **Dashboard "Pacing Insight"** (88%) and the "Synced 2m ago" label are static copy from the design.
- **No auth or onboarding**, by design.

## Notes

- `src/components/BottomNav.tsx` was updated for the SDK 58 tab-bar contract (`expo-router/js-tabs` passes `state`, `emitter` and `navigateToTab`).
- Priority is labelled **Low** in the form's segmented control and **Normal** in badges, matching the Stitch designs.

---

# Phase 2: local SQLite persistence

All data now lives in an on-device SQLite database (`deadline-buddy.db`, via `expo-sqlite`). There is no backend, login or network dependency.

## What works
- Add / edit / delete assignments (title, subject, description, deadline, priority, `reminder_days`, `completed`).
- Defaults: reminder **4 days** before at **8:00 PM** (`src/constants/defaults.ts`; changeable in Settings and persisted).
- **Alert Time** (Settings): the user picks the daily alarm time. It is saved in SQLite, and every pending assignment still on the old default time moves to the new one in the same transaction; the alarms are then re-armed on Android and iOS. Assignments given their own time in the Add / Edit form keep it.
- Filters (All / Pending / Completed / Overdue), search (title, notes, subject code/name) and sorting (deadline, priority, subject) run as SQL queries.
- Calendar reads the visible month and "Coming up next" from SQLite.
- Theme, reminder defaults and vibration are stored in the `settings` table; everything survives app restarts.

## Layout
```
src/db/migrations.ts   versioned migrations (PRAGMA user_version), append-only
src/db/client.ts       opens the DB, WAL + foreign keys, migrates, seeds
src/db/seed.ts         first-launch subjects; demo data only with EXPO_PUBLIC_SEED_DEMO_DATA=true
src/db/rows.ts         row <-> TypeScript interface mappers
src/domain/            pure validation/business rules shared by store and services
src/services/          AssignmentService, SubjectService, SettingsService, DatabaseInfoService
src/store/AppStore.tsx optimistic cache + serial write queue; query hooks (useAssignmentQuery, ...)
tests/                 node:test suites running the real services on node:sqlite
```
Schema: `subjects`, `assignments`, `subtasks` (cascade delete), `settings`. To change the schema add a new entry to `MIGRATIONS`; never edit a shipped one.

## Tests
`npm test` (Node 22+) runs 33 tests: migrations (fresh, v1 upgrade, rollback, newer-DB refusal), CRUD, validation, filters, search (incl. LIKE-escaping), sorting, counts, calendar queries, defaults, seeding, and persistence across closing/reopening a database file.

## Notes / still mocked
- "Calendar integration" is the in-app Calendar screen backed by SQLite; the device calendar is not touched.
- Alarms, alarm audio and Backup/Restore remain placeholders (no real notifications yet).
- Demo data is inserted once on first launch only when `EXPO_PUBLIC_SEED_DEMO_DATA=true` (since Phase 4B the default is an empty app).
- Verified here: tests, `tsc`, Android bundle, and web build (expo-sqlite web is alpha; `metro.config.js` adds the wasm asset type). Not run on a physical device/emulator.

---

# Phase 3: reminders and alarms

Daily 8:00 PM reminders (from 4 days before each deadline until completion), native Kotlin alarms on Android (AlarmManager, BroadcastReceiver, foreground service, looping MediaPlayer, reboot restore) and UNUserNotificationCenter notifications on iOS. Full details, limits, permission handling and device test steps: [`docs/PHASE3_REMINDERS.md`](docs/PHASE3_REMINDERS.md).

* Native code lives in `modules/deadline-alarms` (autolinked). It needs a development build: `npx expo run:android` / `npx expo run:ios`. Expo Go and web run the app without alarms.
* `npm test` runs 107 tests (see `docs/PHASE4A_TEST_REPORT.md`).
* iOS cannot ring continuously: one sound of up to 30 s per notification.

# Phase 4A: testing and optimisation

Full report, coverage matrix, bugs fixed and what is still unverified: [`docs/PHASE4A_TEST_REPORT.md`](docs/PHASE4A_TEST_REPORT.md). `npm test` (107 tests), `npm run test:offline` (no network).

# Phase 4B: backup / restore, polish and release builds

* **Backup and restore** (Settings > Local Data & Storage): JSON export through the system share sheet; restore validates the file (format, version, checksum, every row), shows what will be replaced, keeps a private safety copy and offers "Undo last restore" for 24 h. Nothing is changed if any step fails.
* **First run is empty.** Demo data is opt-in: `EXPO_PUBLIC_SEED_DEMO_DATA=true npx expo start`. The empty dashboard offers "Add your first assignment" and "Restore from a backup".
* Dashboard "Pacing Insight" is computed from completed tasks (hidden when there are none); entrance animations and pulsing dots respect the OS reduce-motion setting; `ErrorBoundary` in `app/_layout.tsx`.
* All text colours meet WCAG AA 4.5:1 in light and dark (`tests/theme.test.ts`); dark splash screen.
* **Release builds** are INTERNET-free (`DB_RELEASE=1`), have OS auto-backup disabled and declare no non-exempt encryption. `app.config.js` layers `DB_*` environment switches over `app.json`.

```bash
scripts/build-android-apk.sh                                   # signed APK in dist/
DB_TEAM_ID=... DB_IOS_BUNDLE_ID=com.you.deadlinebuddy scripts/build-ios-device.sh   # .ipa + install (macOS)
```

Exact commands, sideloading, the free-Apple-ID 7-day limit and bundle-id advice: [`docs/PHASE4B_RELEASE.md`](docs/PHASE4B_RELEASE.md). Release checklist: [`docs/DEPLOYMENT_CHECKLIST.md`](docs/DEPLOYMENT_CHECKLIST.md).

**Verified:** `npm test` (152 tests). **Not verified by the author, run these:** `npx tsc --noEmit` and `npx expo prebuild --no-install` on both platforms (dependencies could not be installed in the authoring environment). **Needs a device or Xcode / Android SDK:** Kotlin and Swift compilation, building the APK / IPA, alarms, share sheet and file picker, and the visual polish.
