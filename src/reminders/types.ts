/**
 * One scheduled reminder ("slot"): the alarm for ONE assignment on ONE calendar day.
 * `id` is deterministic (assignmentId@localDate) so re-scheduling the same slot can never create a duplicate.
 *
 * The wall-clock triple (localDate, hour, minute) is the source of truth; `fireAt` is the epoch the
 * JS side computed for the device's *current* time zone. Native code recomputes it from the triple
 * after a time-zone change or reboot, so the alarm keeps firing at 8:00 PM local time.
 */
export interface ReminderSlot {
  id: string;
  assignmentId: string;
  title: string;
  /** e.g. "CS 452" – shown in the notification body */
  subject: string;
  /** epoch ms */
  fireAt: number;
  /** device-local calendar day, "YYYY-MM-DD" */
  localDate: string;
  hour: number;
  minute: number;
  dueAt: number;
  /** `overdue` once the slot is at/after the deadline (assignment still not completed) */
  kind: 'upcoming' | 'overdue';
}

export type NotificationPermission = 'granted' | 'denied' | 'undetermined';

export interface PermissionStatus {
  platform: 'android' | 'ios' | 'unsupported';
  notifications: NotificationPermission;
  /** Android 12+: SCHEDULE_EXACT_ALARM granted. null on iOS. */
  exactAlarm: boolean | null;
  /** Android 14+: may show the full-screen alarm UI over the lock screen. null elsewhere. */
  fullScreenIntent: boolean | null;
  /** Android: app is exempt from battery optimisation. null on iOS. */
  batteryOptimizationIgnored: boolean | null;
  /** iOS: notification sounds enabled in system settings. null on Android. */
  sound: boolean | null;
  /** iOS: Time Sensitive delivery available (needs the entitlement + user not disabling it). */
  timeSensitive: boolean | null;
  /** Android: an alarm is ringing right now. */
  ringing: boolean;
}

export interface MissedReminder {
  slotId: string;
  assignmentId: string;
  title: string;
  fireAt: number;
}

/** Actions the user took on an iOS notification while the app was not running. */
export interface PendingNativeAction {
  type: 'complete' | 'open';
  assignmentId: string;
  at: number;
}

/** What the native module (Kotlin / Swift) exposes. Everything crosses the bridge as primitives or JSON strings. */
export interface ReminderNative {
  replaceSchedule(slotsJson: string): Promise<number>;
  cancelForAssignment(assignmentId: string): Promise<void>;
  cancelAll(): Promise<void>;
  getScheduled(): Promise<string>;
  getPermissionStatus(): Promise<PermissionStatus>;
  /** iOS shows the system prompt. On Android the JS side uses PermissionsAndroid instead. */
  requestNotificationPermission(): Promise<boolean>;
  openExactAlarmSettings(): Promise<void>;
  openFullScreenIntentSettings(): Promise<void>;
  openBatterySettings(): Promise<void>;
  openNotificationSettings(): Promise<void>;
  recoverMissed(): Promise<string>;
  acknowledgeMissed(slotIds: string[]): Promise<void>;
  consumePendingActions(): Promise<string>;
  stopRinging(): Promise<void>;
  /** One extra reminder for an assignment in `minutes` (alarm screen "Snooze"). Cancelled with the assignment. */
  snooze(assignmentId: string, title: string, subject: string, dueAt: number, minutes: number): Promise<void>;
  /** Schedules a one-off test alarm `seconds` from now (separate from the real schedule). */
  scheduleTest(seconds: number): Promise<void>;
}
