# Phase 3: reminders and alarms

## What the user gets

| Requirement | Behaviour |
|---|---|
| Daily reminder at 8:00 PM, starting 4 days before the deadline | Each assignment carries `reminder.startDaysBefore` (default 4) and `hour:minute` (default 20:00). One alarm per local calendar day from *deadline day − 4* up to the deadline day. |
| Continue until completion | After the deadline the daily reminder continues (as an "Overdue" reminder) for `OVERDUE_REMINDER_DAYS` = 7 days, or until the assignment is completed. Constant in `src/reminders/slots.ts`. |
| Android continuous beep until STOP | `AlarmManager.setAlarmClock` → `AlarmReceiver` → foreground `AlarmService` (type `mediaPlayback`) → looping `MediaPlayer` on the ALARM stream + vibration, until STOP. A 30-minute safety timeout (`MAX_RING_MS`) stops the noise if the phone is left alone and leaves a "missed reminder" notification. |
| STOP = today only | STOP marks only the slots ringing *now* as `SILENCED`. Every future slot stays armed. |
| Complete cancels everything | `toggleComplete / completeAssignment / deleteAssignment` call `cancelForAssignment` immediately (also silences it if it is ringing) and the next reconcile removes any leftovers. Un-completing re-creates the schedule. |
| Deadline / time changes | Every data change triggers a debounced `reconcile`, which sends the **complete desired schedule** to native; native diffs it (cancel removed, re-arm changed). |
| No duplicates | Slot id = `assignmentId@YYYY-MM-DD`. Android: one `PendingIntent` per slot (data URI), re-arming replaces it; `AlarmReceiver` ignores a slot that is not in state `SCHEDULED`. iOS: deterministic notification identifiers (adding replaces). JS: serialized calls + identical-schedule skip. |
| Reboot restore (Android) | `BootReceiver` re-arms from the persisted `AlarmStore` (no JS needed). Also runs on app update, clock change, time-zone change, and when exact-alarm access is granted. |
| Permissions | Notifications (Android 13+ / iOS prompt), exact alarms (Android 12+), full-screen intent (Android 14+), battery optimisation. Settings → *Alarm Reliability* shows each state with a **Fix** button. |
| Time zones | Slots are wall-clock (`localDate + hour + minute`). JS builds them with `new Date(y, m, d, h, min)` (DST-safe: 8 PM stays 8 PM across a 23 h / 25 h day). Android recomputes the epoch from the wall-clock after a time-zone change; iOS uses a calendar trigger without a fixed zone. |
| App terminated | Everything fires from native code; the app does not need to be running. A force-stop removes Android alarms (OS behaviour) – they are re-armed and missed ones reported the next time the app opens. |
| Missed-alarm recovery | Android: slots that were due while the device was off/killed become `MISSED` (quiet notification at boot; toast in-app on next launch). iOS: notifications delivered but not opened are reported on next launch. |

## iOS: honest limits

* A notification sound plays **once, max 30 s** (`deadline_alarm.wav`, ~19 s). iOS has no API to ring until the user stops it, and no foreground service. The Android "beep until STOP" behaviour **cannot** be reproduced on iOS.
* The app is not woken at delivery time, so nothing is rescheduled in the background. Only 64 local notifications can be pending; we schedule the soonest 60 and re-fill each time the app opens. With few assignments (typical) everything is covered; with many, reminders further than ~a week out are added when you next open the app.
* Notification actions: **Mark Done** (cancels that assignment's remaining notifications immediately, completes it in the database on next launch), **Snooze 1 hour**, tap to open.
* The silent switch and Focus modes can mute notifications. **Time Sensitive** delivery (breaks through Focus) needs the capability: add `"entitlements": {"com.apple.developer.usernotifications.time-sensitive": true}` under `expo.ios` in `app.json` and enable it for your App ID. **Critical Alerts** (override silent switch) need a special Apple entitlement and are not used.
* Do not install `expo-notifications` alongside this module; both want to own the notification-centre delegate.

## Android: policy and OEM notes

* `SCHEDULE_EXACT_ALARM` is declared. On Android 14+ it is *denied by default*; without it the app falls back to inexact alarms (can be delayed) and the Settings card shows "Not allowed → Fix". `USE_EXACT_ALARM` (auto-granted) is restricted by Google Play to alarm-clock/calendar apps; switch the permission in the module manifest only if your Play listing qualifies.
* Battery: the card opens the system battery-optimisation list. Many OEMs (Xiaomi, Oppo/Realme, Vivo, Huawei, Samsung "sleeping apps") add their own auto-start / background restrictions that no app can change programmatically; see https://dontkillmyapp.com.
* If the foreground service cannot start (rare), a high-priority notification with the system alarm sound is posted instead.
* Snooze on the in-app alarm screen schedules one extra alarm; it is cancelled with the assignment.

## Code map

```
src/reminders/slots.ts            pure schedule computation (local time, DST, caps)           [tested]
src/reminders/ReminderService.ts  serialized, idempotent reconcile / cancel / recover        [tested]
src/reminders/native.ts           binds the native module, permission requests / fixes
src/reminders/ReminderBridge.tsx  keeps OS schedule in sync (launch, foreground, data changes)
src/reminders/ReliabilityCard.tsx Settings UI
modules/deadline-alarms/          local Expo module (autolinked)
  android/…/Slot.kt AlarmStore.kt AlarmScheduler.kt AlarmReceiver.kt AlarmService.kt
            BootReceiver.kt Notifications.kt DeadlineAlarmsModule.kt  + AndroidManifest.xml, res/raw/alarm_beep.wav
  ios/…/DeadlineAlarmsModule.swift NotificationSupport.swift DeadlineAlarmsAppDelegate.swift
        + Resources/deadline_alarm.wav, DeadlineAlarms.podspec
```

## Building

Native code does not run in Expo Go or on web (the app still works there; alarms are simply unavailable and Settings says so).

```bash
npm install
npx expo run:android      # JDK 17 + Android SDK; USB device or emulator
npx expo run:ios          # macOS + Xcode; real device recommended for sound
```

## Testing

### 1. Automated (logic) – `npm test`
Covers slot generation (4-day window, 8 PM, overdue, grace), DST start/end in `America/New_York`, unique ids, rescheduling, cap, and the service semantics (idempotent reconcile, cancel-on-complete, no resurrection after cancel, no-native fallback) against a fake native layer.
The Kotlin and Swift code is **not** covered by these tests and needs the device checks below.

### 2. Android (device or emulator, API 26+; best on a real phone)
Package: `com.deadlinebuddy.app`.

1. **Permissions** – open Settings → Alarm Reliability. Tap **Fix** on each red row and grant it; rows turn green on return.
2. **Test alarm** – tap *Send test alarm (10 s)*, lock the screen. Expect a looping beep + vibration, notification with **STOP**. Press STOP: sound stops, notification disappears.
3. **Real reminder** – add an assignment due in 2 days; open its reminder sheet and set the reminder time 2 minutes from now. Expect the alarm at that minute.
   `adb shell dumpsys alarm | grep -B1 -A4 com.deadlinebuddy.app` lists the armed alarms (type `RTC_WAKEUP`, alarm-clock entries show `AlarmClockInfo`). You should see one per remaining day.
4. **STOP is today only** – after step 3 press STOP, re-run the `dumpsys` command: tomorrow's alarm is still listed, today's is gone.
5. **Complete cancels** – while it rings, open the app → *Mark Completed*: ringing stops; `dumpsys alarm` shows no alarms for the app.
6. **Reschedule** – edit the deadline; `dumpsys alarm` shows the new dates and no stale ones. Edit twice quickly: no duplicates.
7. **Reboot** – with a future reminder armed: `adb reboot`, unlock the phone once, re-run `dumpsys alarm`: alarms are back **without opening the app**. Reboot *across* a reminder time (power off before 8 PM, on after): a quiet "Missed reminder" notification appears.
8. **Terminated app** – swipe the app away from recents, wait for a reminder: it rings. Then `adb shell am force-stop com.deadlinebuddy.app` (clears alarms by design) and reopen: a "reminders fired while the app was closed" toast appears if one was due, and `dumpsys alarm` is repopulated.
9. **Exact-alarm permission** – `adb shell appops set com.deadlinebuddy.app SCHEDULE_EXACT_ALARM deny`: card shows *Not allowed*; grant it again via **Fix**: alarms are re-armed automatically (system broadcast).
10. **Notification permission** – `adb shell pm revoke com.deadlinebuddy.app android.permission.POST_NOTIFICATIONS`: card shows *Blocked*; the foreground service still rings.
11. **Doze** – `adb shell dumpsys deviceidle force-idle`, wait for a reminder: alarm-clock alarms still fire. `adb shell dumpsys deviceidle unforce` afterwards.
12. **Time zone** – Settings → System → Date & time: turn off automatic time zone, pick another zone: `dumpsys alarm` shows alarms moved so they still fall at 8:00 PM *local* time.
13. **Safety timeout** – leave an alarm ringing 30 min: it stops by itself and posts "Missed reminder".

### 3. iOS (real device recommended)
1. Settings → Alarm Reliability → *Notifications* → allow when prompted.
2. *Send test alarm (10 s)*, lock the phone: banner + custom tone (~19 s, once). Long-press the notification: **Mark Done**, **Snooze 1 hour** appear (only on the real reminders; the test uses the same category).
3. Add an assignment, set the reminder 2 minutes ahead, force-quit the app, wait: notification arrives. Tap **Mark Done** with the app closed; open the app: the assignment is completed and no further notifications remain (Settings → Notifications shows none pending).
4. Change the deadline and reopen: old notifications are replaced (no duplicates).
5. Change the device time zone (Settings → General → Date & Time): reminders still fire at 8:00 PM local.
6. Toggle Silent switch / Focus to observe iOS limits (documented above).
