/**
 * Executable model of the Android native layer (AlarmStore + AlarmScheduler + AlarmReceiver + AlarmService +
 * BootReceiver + module functions), written line-by-line from the Kotlin sources in
 * modules/deadline-alarms/android. It lets the REAL TypeScript ReminderService / resume logic be driven through
 * reboot, force-stop, STOP, permission and time-zone scenarios under Node.
 *
 * It is a model: it proves the algorithm, not the Kotlin compiler or the Android OS. Device checks remain in
 * docs/PHASE3_REMINDERS.md.
 */
import type { PermissionStatus, ReminderNative, ReminderSlot } from '@/reminders/types';

export const LATE_FIRE_MS = 2 * 60_000;
export const MISSED_WINDOW_MS = 24 * 3_600_000;
export const MAX_RING_MS = 30 * 60_000;
const KEEP_FINISHED_MS = 48 * 3_600_000;

type State = 'SCHEDULED' | 'FIRED' | 'SILENCED' | 'MISSED';
export interface StoredSlot extends ReminderSlot { state: State; stateAt: number }

export function zoneOffsetMs(zone: string, epoch: number): number {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const p = Object.fromEntries(f.formatToParts(new Date(epoch)).map((x) => [x.type, x.value]));
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return asUtc - Math.floor(epoch / 1000) * 1000;
}

/** Wall-clock "localDate hour:minute" -> epoch in `zone` (what Slot.recomputeFireAt does with Calendar). */
export function wallToEpoch(localDate: string, hour: number, minute: number, zone: string): number {
  const [y, m, d] = localDate.split('-').map(Number);
  const guess = Date.UTC(y, m - 1, d, hour, minute);
  const first = guess - zoneOffsetMs(zone, guess);
  return guess - zoneOffsetMs(zone, first);
}

const isTest = (id: string) => id.startsWith('__test@');
const isEphemeral = (id: string) => isTest(id) || id.startsWith('__snooze@');

export class AndroidModel implements ReminderNative {
  now = 0;
  zone = 'UTC';
  store: StoredSlot[] = [];                              // SharedPreferences: survives reboot / force-stop
  alarms = new Map<string, { at: number; exact: boolean }>(); // AlarmManager: lost on reboot / force-stop
  ringing: StoredSlot[] = [];                            // AlarmService.active
  ringStartedAt = 0;
  rings: { id: string; at: number }[] = [];              // every time a slot started ringing
  notifications: string[] = [];                          // posted notifications ("missed:a@d", "fallback:a@d")
  exactAllowed = true;
  notificationsGranted = true;
  batteryIgnored = false;

  // ------------------------------------------------------------------ AlarmScheduler
  private arm(s: StoredSlot) { this.alarms.set(s.id, { at: s.fireAt, exact: this.exactAllowed }); }
  private cancel(id: string) { this.alarms.delete(id); }

  /** AlarmScheduler.restoreAll(): reboot, app update, clock / time-zone change, exact-alarm access granted. */
  restoreAll(): StoredSlot[] {
    const missed: StoredSlot[] = [];
    for (const s of [...this.store]) {
      if (s.state !== 'SCHEDULED') continue;
      if (isEphemeral(s.id) && s.fireAt <= this.now - LATE_FIRE_MS) { this.cancel(s.id); this.store = this.store.filter((x) => x !== s); continue; }
      s.fireAt = isEphemeral(s.id) ? s.fireAt : wallToEpoch(s.localDate, s.hour, s.minute, this.zone);
      if (s.fireAt > this.now - LATE_FIRE_MS) this.arm(s);
      else if (this.now - s.fireAt <= MISSED_WINDOW_MS) { this.cancel(s.id); s.state = 'MISSED'; s.stateAt = this.now; missed.push(s); }
      else { this.cancel(s.id); this.store = this.store.filter((x) => x !== s); }
    }
    this.prune();
    return missed;
  }

  private prune() {
    this.store = this.store.filter((s) => !(s.state !== 'SCHEDULED' && s.state !== 'MISSED' && this.now - s.stateAt > KEEP_FINISHED_MS));
  }

  // ------------------------------------------------------------------ AlarmReceiver + AlarmService
  private fire(id: string, exact = true) {
    const slot = this.store.find((s) => s.id === id);
    if (!slot || slot.state !== 'SCHEDULED') return; // cancelled meanwhile / duplicate delivery
    slot.state = 'FIRED';
    slot.stateAt = this.now;
    // Android 12+: a foreground service may only start from the background for exact alarms.
    if (!exact) { this.notifications.push(`fallback:${id}`); return; }
    if (!this.ringing.length) this.ringStartedAt = this.now;
    if (!this.ringing.some((r) => r.id === id)) this.ringing.push(slot);
    this.rings.push({ id, at: this.now });
  }

  /** Notification STOP button / alarm screen Stop: silence what rings now; future slots untouched. */
  stop() {
    for (const s of this.ringing) { s.state = 'SILENCED'; s.stateAt = this.now; }
    this.ringing = [];
  }

  private timeout() {
    const slots = this.ringing;
    for (const s of slots) { s.state = 'MISSED'; s.stateAt = this.now; }
    this.ringing = [];
    this.notifications.push(`missed:${slots.map((s) => s.id).join(',')}`);
  }

  get isRinging() { return this.ringing.length > 0; }

  /** Advance the clock to `to`, delivering alarms / the ring timeout in chronological order. */
  advanceTo(to: number) {
    for (;;) {
      let next: { at: number; kind: 'alarm' | 'timeout'; id?: string } | null = null;
      for (const [id, a] of this.alarms) if (a.at <= to && (!next || a.at < next.at)) next = { at: a.at, kind: 'alarm', id };
      if (this.ringing.length && this.ringStartedAt + MAX_RING_MS <= to && (!next || this.ringStartedAt + MAX_RING_MS < next.at)) next = { at: this.ringStartedAt + MAX_RING_MS, kind: 'timeout' };
      if (!next) break;
      this.now = Math.max(this.now, next.at);
      if (next.kind === 'timeout') this.timeout();
      else { const exact = this.alarms.get(next.id!)!.exact; this.alarms.delete(next.id!); this.fire(next.id!, exact); }
    }
    this.now = Math.max(this.now, to);
  }

  // ------------------------------------------------------------------ device events
  /** User swipes the app away: nothing changes (alarms live in the system). */
  swipeAway() {}
  /** Settings > Force stop: the system removes every alarm; stored data stays. */
  forceStop() { this.alarms.clear(); this.ringing = []; }
  /** Device off at `offAt`, on again at `onAt`: alarms lost, BOOT_COMPLETED restores them. */
  reboot(offAt: number, onAt: number) {
    this.advanceTo(offAt);
    this.alarms.clear();
    this.ringing = [];
    this.now = onAt;
    const missed = this.restoreAll();
    if (missed.length) this.notifications.push(`missed:${missed.map((m) => m.id).join(',')}`);
  }
  changeTimeZone(zone: string) { this.zone = zone; this.restoreAll(); }
  grantExact() { this.exactAllowed = true; this.restoreAll(); }
  /** Revoking SCHEDULE_EXACT_ALARM kills the app and removes its exact alarms. */
  revokeExact() { this.exactAllowed = false; this.alarms.clear(); this.ringing = []; }

  // ------------------------------------------------------------------ ReminderNative (module functions)
  async replaceSchedule(json: string): Promise<number> {
    const incoming: StoredSlot[] = (JSON.parse(json) as ReminderSlot[]).map((s) => ({ ...s, state: 'SCHEDULED' as State, stateAt: 0 }));
    const keep = new Set(incoming.map((s) => s.id));
    const byId = new Map(this.store.map((s) => [s.id, s]));
    for (const old of [...this.store]) {
      if (isEphemeral(old.id) || keep.has(old.id)) continue;
      if (old.state === 'SCHEDULED') { this.cancel(old.id); this.store = this.store.filter((x) => x !== old); }
    }
    for (const n of incoming) {
      const old = byId.get(n.id);
      if (old && old.state !== 'SCHEDULED' && old.fireAt === n.fireAt) continue; // already rang / silenced / missed
      this.store = this.store.filter((x) => x.id !== n.id);
      this.store.push(n);
      this.arm(n);
    }
    this.prune();
    return this.store.filter((s) => s.state === 'SCHEDULED' && !isEphemeral(s.id)).length;
  }

  async cancelForAssignment(assignmentId: string) {
    for (const s of this.store.filter((x) => x.assignmentId === assignmentId)) this.cancel(s.id);
    this.store = this.store.filter((s) => s.assignmentId !== assignmentId);
    this.ringing = this.ringing.filter((s) => s.assignmentId !== assignmentId);
  }
  async cancelAll() { this.alarms.clear(); this.store = []; this.ringing = []; }
  async getScheduled() { return JSON.stringify(this.store.filter((s) => s.state === 'SCHEDULED').sort((a, b) => a.fireAt - b.fireAt)); }

  async recoverMissed() {
    for (const s of this.store) {
      if (isEphemeral(s.id) || s.state !== 'SCHEDULED') continue;
      if (s.fireAt < this.now - LATE_FIRE_MS && this.now - s.fireAt <= MISSED_WINDOW_MS) { this.cancel(s.id); s.state = 'MISSED'; s.stateAt = this.now; }
    }
    return JSON.stringify(this.store.filter((s) => s.state === 'MISSED').map((s) => ({ slotId: s.id, assignmentId: s.assignmentId, title: s.title, fireAt: s.fireAt })));
  }
  async acknowledgeMissed(ids: string[]) { this.store = this.store.filter((s) => !(ids.includes(s.id) && s.state === 'MISSED')); }
  async consumePendingActions() { return '[]'; }
  async stopRinging() { this.stop(); }
  async snooze(assignmentId: string, title: string, subject: string, dueAt: number, minutes: number) {
    const at = this.now + Math.max(1, minutes) * 60_000;
    const s: StoredSlot = { id: `__snooze@${assignmentId}@${at}`, assignmentId, title, subject, fireAt: at, localDate: '', hour: 0, minute: 0, dueAt, kind: 'upcoming', state: 'SCHEDULED', stateAt: 0 };
    this.store.push(s); this.arm(s); this.stop();
  }
  async scheduleTest(seconds: number) {
    const at = this.now + Math.max(1, seconds) * 1000;
    const s: StoredSlot = { id: `__test@${at}`, assignmentId: '__test', title: 'Test alarm', subject: '', fireAt: at, localDate: '', hour: 0, minute: 0, dueAt: at, kind: 'upcoming', state: 'SCHEDULED', stateAt: 0 };
    this.store.push(s); this.arm(s);
  }
  async getPermissionStatus(): Promise<PermissionStatus> {
    return { platform: 'android', notifications: this.notificationsGranted ? 'granted' : 'denied', exactAlarm: this.exactAllowed, fullScreenIntent: true, batteryOptimizationIgnored: this.batteryIgnored, sound: null, timeSensitive: null, ringing: this.isRinging };
  }
  async requestNotificationPermission() { return this.notificationsGranted; }
  async openExactAlarmSettings() {}
  async openFullScreenIntentSettings() {}
  async openBatterySettings() {}
  async openNotificationSettings() {}

  // ------------------------------------------------------------------ helpers for assertions
  armedIds() { return [...this.alarms.keys()].sort(); }
  scheduledFor(assignmentId: string) { return this.store.filter((s) => s.assignmentId === assignmentId && s.state === 'SCHEDULED'); }
}
