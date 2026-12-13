# Phase 4A: test, optimisation and bug-fix report

Run `npm test` (107 tests, ~25 s) and `npm run test:offline` (same suite with the network namespace removed, Linux).
`npx tsc --noEmit`, `npx expo export --platform android` and `--platform web` all pass.

## How far each result can be trusted

| Label | Meaning |
|---|---|
| **REAL** | The actual production code ran: TypeScript, SQL migrations/services on SQLite (`node:sqlite`). |
| **MODEL** | The real TypeScript (`ReminderService`, `runResume`, slot computation) ran against an executable model of the Kotlin / Swift behaviour (`tests/helpers/androidModel.ts`, `iosModel.ts`), written line-by-line from the native sources. It proves the algorithm; it does **not** prove the Kotlin/Swift compiles or that the OS behaves as modelled. |
| **DEVICE** | Needs a phone/emulator. Not run here (no Android SDK / Xcode in this environment). Steps in `docs/PHASE3_REMINDERS.md`. |

## Coverage matrix

| Area requested | Tests | Level | Result |
|---|---|---|---|
| Assignment CRUD + SQLite persistence | `assignments`, `crudExtra`, `services`, `migrations` (44) incl. unicode/SQL-metachar text, 50 concurrent writes, rollback on failed insert/update, boundary deadlines, close/reopen of a database file, migrations v1→v2, newer-DB refusal | REAL | pass |
| Four-day reminder calculation | `reminderSlots`, `reminderTimezones` (26): 4 days × 8 PM, overdue tail, grace window, custom time/interval, 0 and 30 days, month/year/leap-day roll-over, deadline just after midnight, 8 zones incl. half-hour/45-min/+14 offsets, DST start & end (23 h / 25 h gaps), Lord Howe 30-min DST | REAL | pass |
| Daily 8 PM alarm scheduling | Android A1, iOS I1 | MODEL | pass |
| STOP and next-day recurrence | A2 (4 consecutive days), A3 (STOP then app opens inside grace window: no second ring), A4 (30-min timeout then next day rings), A9 (3 overlapping alarms, one STOP) | MODEL | pass |
| Completion and deadline changes | A5, A6, A7, I2, I3 | MODEL | pass |
| Duplicate alarm prevention | A8 (4 concurrent + forced reconciles, duplicate delivery), I2, `reminderService` | MODEL / REAL | pass |
| App termination | T1 swipe away, T2 force-stop → missed reported once and schedule re-armed, I4 (iOS Mark Done with app closed) | MODEL | pass |
| Device reboot | R1 (restored with no JS), R2 (off across 8 PM → quiet missed notification), R3 (off 3 days → only last 24 h reported), R4 (due within 2 min of boot still rings) | MODEL | pass |
| Permissions denied / restored | P1 notifications, P2 exact alarm (fallback notification → granted → exact re-arm), P3 revoked+restored while closed, I8 iOS | MODEL | pass |
| Time-zone change, missed reminders | Z1 (native recompute equals JS recompute in new zone), Z2 (travel east: past slot reported missed, not rung late), I7 | MODEL | pass |
| Android / iOS differences | iOS: sound once per notification, 60-notification cap and refill on open, Snooze/Mark Done, no continuous ring; Android: foreground ring, exact-alarm gate, boot restore | MODEL | pass |
| Offline | `offline` (static scan: no network API / backend / auth / analytics package / INTERNET permission), full suite under `unshare -rn`, web build loads and runs with the browser set offline, no runtime errors | REAL | pass |
| Compiling Kotlin / Swift, real alarms, real sound, Doze, OEM battery killers | – | DEVICE | **not run** |

## Bugs found and fixed

1. **Toast context value changed on every render** (`src/components/Toast.tsx`). The reminder bridge depended on it, so every toast re-ran the launch/foreground "resume" (missed-reminder recovery + forced reconcile). Fixed: memoised the value, and the bridge now holds its callbacks in a ref so they never change identity.
2. **Mark Done could resurrect reminders** (`src/reminders/resume.ts`, found by test I4). Completing from an iOS notification while the app was closed removed the reminders, but the next-launch forced reconcile used the not-yet-updated assignment list and re-created them until the following data change. Fixed: assignments completed by a notification action are treated as completed in that reconcile. Resume logic was extracted so the exact production sequence is what the tests run.
3. **Silent write failures.** A failed SQLite write only logged to the console. Now the store reloads the true state (as before) and shows "Couldn't save that change" (`writeError`).
4. **Startup failure was a dead end.** The error screen now has **Try again**.
5. Minor: `buildSchedule` looked up each subject with `find()` (O(n·subjects)); now a `Map`.

Model-test corrections (not product bugs): two test-expectation mistakes and one model mistake (inexact-alarm flag read after deletion) were fixed while writing the suite.

## Performance (3,000 assignments, Node SQLite; shape matters more than absolute ms on a phone)

| Operation | ms |
|---|---|
| bulk insert 3,000 (+ subtasks, completion) in one transaction | 604 |
| `listAll` (cache warm-up after each write drain) | 31 |
| filter pending + sort by priority | 18 |
| filter overdue / search / counts / calendar month / next due | 5 / 5 / 1 / 7 / 0 |
| single write (toggle + complete) | 1 |
| build reminder schedule for ~1,500 pending (capped to 200) | 14 |

`EXPLAIN QUERY PLAN` is asserted for overdue, calendar range, next-due and subtask lookups: all use indexes. `LIKE '%term%'` search scans the table by nature; at 3,000 rows it takes 5 ms. No schema change was needed.

## Behaviours the tests pin down (worth knowing)

* Editing the reminder time to a later time on a day that already rang creates a fresh slot and rings again that day (the user explicitly asked for the new time). A3 covers the other case: a silenced slot is *not* re-rung when the same time is re-sent.
* iOS: only the soonest 60 notifications exist. With many assignments, later ones are added when the app is next opened; without opening, only those 60 can fire. This is an OS limit.
* Android: revoking "Alarms & reminders" kills the app and removes its exact alarms; they come back when the permission is granted (system broadcast) or the app is next opened.
* After a force-stop nothing can ring until the app is opened again (OS behaviour); the missed reminders are then reported once.

## Not verified / residual risk

* Kotlin and Swift sources have **not been compiled**; syntax-checked only. Expect to fix a few compile errors on the first real build.
* Model assumptions that need a device to confirm: foreground service may not start from an inexact alarm on Android 12+ (fallback notification); iOS calendar triggers follow a time-zone change; iOS delivers notifications scheduled while permission was denied once it is granted (the app re-adds them on foreground anyway).
* Web persistence across reload was verified in Phase 2; the Phase 4A web run confirmed the app renders and operates offline with no console errors but did not re-measure counts.
