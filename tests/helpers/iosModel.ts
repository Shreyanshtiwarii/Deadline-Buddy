/**
 * Executable model of the iOS native layer (DeadlineAlarmsModule.swift + NotificationSupport.swift +
 * ReminderNotificationDelegate), used to drive the real ReminderService. Model only: it proves the algorithm,
 * not UNUserNotificationCenter itself.
 */
import type { PermissionStatus, ReminderNative, ReminderSlot } from '@/reminders/types';

const SLOT = 'db.slot.';
const SNOOZE = 'db.snooze.';
const MAX_PENDING = 60;

interface Req { id: string; fireAt: number; assignmentId: string; slotId: string; title: string; kind: string }

export class IosModel implements ReminderNative {
  now = 0;
  pending = new Map<string, Req>();
  delivered = new Map<string, Req>();
  sounds: { id: string; at: number }[] = [];       // each notification plays its sound ONCE
  actionQueue: { type: string; assignmentId: string; at: number }[] = [];  // UserDefaults
  authorization: 'granted' | 'denied' | 'undetermined' = 'granted';

  /** Time passes: due notifications are delivered (if authorised). The app is NOT woken. */
  advanceTo(to: number) {
    const due = [...this.pending.values()].filter((r) => r.fireAt <= to).sort((a, b) => a.fireAt - b.fireAt);
    for (const r of due) {
      this.pending.delete(r.id);
      if (this.authorization === 'granted') { this.delivered.set(r.id, r); this.sounds.push({ id: r.id, at: r.fireAt }); }
    }
    this.now = Math.max(this.now, to);
  }

  /** Delegate didReceive(response:). */
  tapAction(id: string, action: 'complete' | 'snooze' | 'open') {
    const r = this.delivered.get(id);
    if (!r) throw new Error('notification not delivered');
    if (action === 'complete') {
      this.removeAllFor(r.assignmentId);
      this.actionQueue.push({ type: 'complete', assignmentId: r.assignmentId, at: this.now });
    } else if (action === 'snooze') {
      const sid = `${SNOOZE}${r.assignmentId}.${this.now}`;
      this.pending.set(sid, { ...r, id: sid, fireAt: this.now + 3_600_000 });
    } else {
      this.actionQueue.push({ type: 'open', assignmentId: r.assignmentId, at: this.now });
    }
    this.delivered.delete(id);
  }

  private removeAllFor(assignmentId: string) {
    for (const [k, v] of this.pending) if (v.assignmentId === assignmentId) this.pending.delete(k);
    for (const [k, v] of this.delivered) if (v.assignmentId === assignmentId) this.delivered.delete(k);
  }

  async replaceSchedule(json: string): Promise<number> {
    const all = JSON.parse(json) as ReminderSlot[];
    const slots = all.filter((s) => s.fireAt > this.now + 1000).sort((a, b) => a.fireAt - b.fireAt).slice(0, MAX_PENDING);
    const wanted = new Set(slots.map((s) => SLOT + s.id));
    for (const k of [...this.pending.keys()]) if (k.startsWith(SLOT) && !wanted.has(k)) this.pending.delete(k);
    for (const s of slots) this.pending.set(SLOT + s.id, { id: SLOT + s.id, fireAt: s.fireAt, assignmentId: s.assignmentId, slotId: s.id, title: s.title, kind: s.kind }); // same id replaces
    return slots.length;
  }
  async cancelForAssignment(id: string) { this.removeAllFor(id); }
  async cancelAll() { this.pending.clear(); this.delivered.clear(); }
  async getScheduled() { return JSON.stringify([...this.pending.values()].filter((r) => r.id.startsWith(SLOT))); }
  async recoverMissed() {
    return JSON.stringify([...this.delivered.values()].filter((r) => r.id.startsWith(SLOT)).map((r) => ({ slotId: r.slotId, assignmentId: r.assignmentId, title: r.title, fireAt: r.fireAt })));
  }
  async acknowledgeMissed(ids: string[]) { for (const i of ids) this.delivered.delete(SLOT + i); }
  async consumePendingActions() { const q = this.actionQueue; this.actionQueue = []; return JSON.stringify(q); }
  async stopRinging() {} // iOS cannot stop a playing notification sound
  async snooze(assignmentId: string, title: string, _s: string, _d: number, minutes: number) {
    const id = `${SNOOZE}${assignmentId}.${this.now}`;
    this.pending.set(id, { id, fireAt: this.now + minutes * 60_000, assignmentId, slotId: 'snooze', title, kind: 'upcoming' });
  }
  async scheduleTest(seconds: number) {
    const id = `db.test.${this.now}`;
    this.pending.set(id, { id, fireAt: this.now + seconds * 1000, assignmentId: '__test', slotId: 'test', title: 'Test reminder', kind: 'upcoming' });
  }
  async getPermissionStatus(): Promise<PermissionStatus> {
    return { platform: 'ios', notifications: this.authorization, exactAlarm: null, fullScreenIntent: null, batteryOptimizationIgnored: null, sound: this.authorization === 'granted', timeSensitive: false, ringing: false };
  }
  async requestNotificationPermission() { return this.authorization === 'granted'; }
  async openExactAlarmSettings() {}
  async openFullScreenIntentSettings() {}
  async openBatterySettings() {}
  async openNotificationSettings() {}
}
