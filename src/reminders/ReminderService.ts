import type { Assignment, Subject } from '@/types';
import { buildSchedule } from './slots';
import type { MissedReminder, PendingNativeAction, PermissionStatus, ReminderNative, ReminderSlot } from './types';

export interface ReconcileResult {
  /** How many alarms the native layer now has armed. */
  armed: number;
  slots: ReminderSlot[];
  /** True when nothing was sent because the schedule was identical to the last one. */
  skipped: boolean;
}

/**
 * Keeps the OS alarm schedule in sync with the database.
 *
 * - `reconcile` is declarative and idempotent: it computes the full desired schedule and hands it to
 *   native, which diffs it against what it already has. Calling it twice cannot create duplicates.
 * - All calls run one after another (a promise chain) so a stale reconcile can never overtake a cancel.
 */
export class ReminderService {
  private chain: Promise<unknown> = Promise.resolve();
  private lastSignature: string | null = null;

  constructor(
    private readonly native: ReminderNative | null,
    private readonly cap: number,
  ) {}

  get available(): boolean {
    return this.native !== null;
  }

  private run<T>(job: () => Promise<T>): Promise<T> {
    const next = this.chain.then(job, job);
    this.chain = next.catch(() => undefined);
    return next;
  }

  /**
   * @param force send even if identical to the last schedule (use after app start / foreground:
   *              the OS may have dropped alarms since, e.g. after a force-stop).
   */
  reconcile(assignments: Assignment[], subjects: Subject[], now = Date.now(), force = false): Promise<ReconcileResult> {
    const slots = buildSchedule(assignments, subjects, now, this.cap);
    const json = JSON.stringify(slots);
    return this.run(async () => {
      if (!this.native) return { armed: 0, slots, skipped: true };
      if (!force && json === this.lastSignature) return { armed: slots.length, slots, skipped: true };
      const armed = await this.native.replaceSchedule(json);
      this.lastSignature = json;
      return { armed, slots, skipped: false };
    });
  }

  /** Immediate cancel (assignment completed / deleted). Also silences it if it is ringing right now. */
  cancelForAssignment(assignmentId: string): Promise<void> {
    return this.run(async () => {
      this.lastSignature = null;
      await this.native?.cancelForAssignment(assignmentId);
    });
  }

  cancelAll(): Promise<void> {
    return this.run(async () => {
      this.lastSignature = null;
      await this.native?.cancelAll();
    });
  }

  /** Reminders that should have fired while the app/device was off. Call before `reconcile`. */
  async recoverMissed(): Promise<MissedReminder[]> {
    if (!this.native) return [];
    return this.run(async () => JSON.parse(await this.native!.recoverMissed()) as MissedReminder[]);
  }

  acknowledgeMissed(ids: string[]): Promise<void> {
    return this.native && ids.length ? this.run(() => this.native!.acknowledgeMissed(ids)) : Promise.resolve();
  }

  /** iOS: actions tapped on a notification while the app was closed. */
  async consumePendingActions(): Promise<PendingNativeAction[]> {
    if (!this.native) return [];
    return this.run(async () => JSON.parse(await this.native!.consumePendingActions()) as PendingNativeAction[]);
  }

  async getScheduled(): Promise<ReminderSlot[]> {
    return this.native ? (JSON.parse(await this.native.getScheduled()) as ReminderSlot[]) : [];
  }

  getPermissionStatus(): Promise<PermissionStatus> {
    return this.native
      ? this.native.getPermissionStatus()
      : Promise.resolve({ platform: 'unsupported', notifications: 'undetermined', exactAlarm: null, fullScreenIntent: null, batteryOptimizationIgnored: null, sound: null, timeSensitive: null, ringing: false });
  }

  stopRinging(): Promise<void> {
    return this.native?.stopRinging() ?? Promise.resolve();
  }

  snooze(a: Pick<Assignment, 'id' | 'title' | 'dueAt'>, subjectLabel: string, minutes = 15): Promise<void> {
    return this.native?.snooze(a.id, a.title, subjectLabel, a.dueAt, minutes) ?? Promise.resolve();
  }

  scheduleTest(seconds: number): Promise<void> {
    return this.native?.scheduleTest(seconds) ?? Promise.resolve();
  }
}
