import type { Assignment, ReminderConfig } from '@/types';
import { MS_DAY, MS_HOUR, MS_MIN, addDays, calendarDaysBetween, dayShort, formatHM, relativeDayWord, withTime } from './time';

/** "Distributed Systems Lab 3: Raft Consensus" -> "Raft Consensus" (the part after the colon). */
export function shortTitle(title: string): string {
  const i = title.indexOf(':');
  return i >= 0 && i < title.length - 1 ? title.slice(i + 1).trim() : title;
}

/** Banner label: "Raft Consensus Lab" – keeps the "Lab" the course prefix carried. */
export function focusLabel(title: string): string {
  const i = title.indexOf(':');
  if (i < 0) return title;
  const prefix = title.slice(0, i);
  const rest = shortTitle(title);
  return /\bLab\b/i.test(prefix) && !/\bLab\b/i.test(rest) ? `${rest} Lab` : rest;
}

/** "11:59 PM" -> "11 PM", "5:30 PM" -> "5:30 PM" (compact style of the Weekly Load Radar). */
export function formatCompactTime(ts: number): string {
  const d = new Date(ts);
  const h = d.getHours();
  const m = d.getMinutes();
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const suffix = h >= 12 ? 'PM' : 'AM';
  return m === 0 || m >= 45 ? `${h12} ${suffix}` : `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

/** "Tomorrow 11 PM" / "Today 5 PM" / "Fri 2 PM" */
export function formatPeak(ts: number, now = Date.now()): string {
  const rel = relativeDayWord(ts, now);
  return `${rel ?? dayShort(new Date(ts).getDay())} ${formatCompactTime(ts)}`;
}

/** 1 -> "1 day before", 7 -> "1 week before" */
export function formatDaysBefore(days: number): string {
  if (days === 7) return '1 week before';
  return `${days} day${days === 1 ? '' : 's'} before`;
}

/** Compact "2h 15m" / "45m" / "3d 4h" duration. */
export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / MS_MIN));
  const d = Math.floor(total / 1440);
  const h = Math.floor((total % 1440) / 60);
  const m = total % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  return `${Math.max(1, m)}m`;
}

/**
 * Next time the daily reminder will fire for an assignment: the reminder runs once a day
 * at hour:minute, starting `startDaysBefore` days ahead of the deadline, until the deadline.
 */
export function nextReminderAt(a: Pick<Assignment, 'dueAt' | 'completed' | 'reminder'>, now = Date.now()): number | null {
  const r: ReminderConfig = a.reminder;
  if (!r.enabled || a.completed || a.dueAt <= now) return null;
  const windowStart = a.dueAt - r.startDaysBefore * MS_DAY;
  for (let i = 0; i <= r.startDaysBefore + 1; i++) {
    const t = withTime(addDays(now, i), r.hour, r.minute);
    if (t > now && t >= windowStart && t < a.dueAt) return t;
  }
  return null;
}

/** "tomorrow at 8:00 PM" / "today at 8:00 PM" for the alarm footer. */
export function formatNextPing(hour: number, minute: number, now = Date.now()): string {
  const todayAt = withTime(now, hour, minute);
  return `${todayAt > now ? 'today' : 'tomorrow'} at ${formatHM(hour, minute)}`;
}

/** "T-Minus 5 Days" label used on the Add Assignment screen. */
export function formatTMinus(dueAt: number, now = Date.now()): string {
  const days = calendarDaysBetween(now, dueAt);
  if (dueAt < now) return 'In the past';
  if (days === 0) return 'Due Today';
  return `T-Minus ${days} Day${days === 1 ? '' : 's'}`;
}

/** "124h 18m" total remaining, never negative. */
export function formatTotalHM(ms: number): string {
  const total = Math.max(0, Math.floor(ms / MS_MIN));
  return `${Math.floor(total / 60)}h ${String(total % 60).padStart(2, '0')}m`;
}

export { MS_HOUR };
