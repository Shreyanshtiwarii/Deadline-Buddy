/**
 * Date/time helpers. Hand-rolled (no Intl) so output is identical on Hermes,
 * JSC and web.
 */

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const MS_MIN = 60_000;
export const MS_HOUR = 3_600_000;
export const MS_DAY = 86_400_000;

export const monthName = (m: number) => MONTHS[m];
export const monthShort = (m: number) => MONTHS[m].slice(0, 3);
export const dayName = (d: number) => DAYS[d];
export const dayShort = (d: number) => DAYS[d].slice(0, 3);

export function startOfDay(ts: number | Date): Date {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function isSameDay(a: number | Date, b: number | Date): boolean {
  return startOfDay(a).getTime() === startOfDay(b).getTime();
}

/** Whole calendar days from `from` to `to` (can be negative). */
export function calendarDaysBetween(from: number | Date, to: number | Date): number {
  const a = startOfDay(from);
  const b = startOfDay(to);
  return Math.round((b.getTime() - a.getTime()) / MS_DAY);
}

export function formatTime(ts: number | Date): string {
  const d = new Date(ts);
  return formatHM(d.getHours(), d.getMinutes());
}

/** 20, 0 -> "8:00 PM" */
export function formatHM(hour: number, minute: number): string {
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  const suffix = hour >= 12 ? 'PM' : 'AM';
  return `${h12}:${String(minute).padStart(2, '0')} ${suffix}`;
}

/** "Thu, Oct 24" */
export function formatShortDate(ts: number | Date): string {
  const d = new Date(ts);
  return `${dayShort(d.getDay())}, ${monthShort(d.getMonth())} ${d.getDate()}`;
}

/** "Friday, Nov 1, 2024" */
export function formatLongDate(ts: number | Date): string {
  const d = new Date(ts);
  return `${dayName(d.getDay())}, ${monthShort(d.getMonth())} ${d.getDate()}, ${d.getFullYear()}`;
}

/** "Friday, October 25, 2024" */
export function formatFullDate(ts: number | Date): string {
  const d = new Date(ts);
  return `${dayName(d.getDay())}, ${monthName(d.getMonth())} ${d.getDate()}, ${d.getFullYear()}`;
}

/** "Oct 25" */
export function formatMonthDay(ts: number | Date): string {
  const d = new Date(ts);
  return `${monthShort(d.getMonth())} ${d.getDate()}`;
}

export function greeting(now = new Date()): string {
  const h = now.getHours();
  if (h < 5) return 'Good Night';
  if (h < 12) return 'Good Morning';
  if (h < 17) return 'Good Afternoon';
  return 'Good Evening';
}

export function greetingSubline(now = new Date()): string {
  const h = now.getHours();
  if (h < 12 && h >= 5) return "Let's get ahead of your deadlines today.";
  if (h < 17 && h >= 12) return "Let's keep your deadlines moving this afternoon.";
  return "Let's stay ahead of your deadlines tonight.";
}

/** Relative day word: "Today" | "Tomorrow" | null */
export function relativeDayWord(ts: number, now = Date.now()): 'Today' | 'Tomorrow' | 'Yesterday' | null {
  const diff = calendarDaysBetween(now, ts);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  return null;
}

/** Dashboard footer style: "Tomorrow, Oct 25 • 11:59 PM" / "Sunday, Oct 27 • 5:00 PM" / "Wed, Oct 30 • 2:00 PM" */
export function formatDueDashboard(ts: number, now = Date.now()): string {
  const d = new Date(ts);
  const rel = relativeDayWord(ts, now);
  const md = formatMonthDay(ts);
  const diff = calendarDaysBetween(now, ts);
  if (rel) return `${rel}, ${md} • ${formatTime(ts)}`;
  const day = diff > 0 && diff < 5 ? dayName(d.getDay()) : dayShort(d.getDay());
  return `${day}, ${md} • ${formatTime(ts)}`;
}

/** Assignments list style: "Tomorrow, 11:59 PM" / "Oct 27 (Sun, 5:00 PM)" / "Nov 4 · 11:59 PM" */
export function formatDueList(ts: number, now = Date.now()): string {
  const d = new Date(ts);
  const rel = relativeDayWord(ts, now);
  if (rel) return `${rel}, ${formatTime(ts)}`;
  const diff = calendarDaysBetween(now, ts);
  if (diff > 0 && diff <= 4) return `${formatMonthDay(ts)} (${dayShort(d.getDay())}, ${formatTime(ts)})`;
  return `${formatMonthDay(ts)} · ${formatTime(ts)}`;
}

/** "Due: Tonight, 11:59 PM" / "Due: Tomorrow, 4:00 PM" */
export function formatDueShort(ts: number, now = Date.now()): string {
  const rel = relativeDayWord(ts, now);
  const hour = new Date(ts).getHours();
  if (rel === 'Today') return `Due: ${hour >= 18 ? 'Tonight' : 'Today'}, ${formatTime(ts)}`;
  if (rel) return `Due: ${rel}, ${formatTime(ts)}`;
  return `Due: ${formatMonthDay(ts)}, ${formatTime(ts)}`;
}

export type Remaining = { negative: boolean; days: number; hours: number; minutes: number; seconds: number; totalHours: number; totalMs: number };

export function remaining(dueAt: number, now = Date.now()): Remaining {
  const diff = dueAt - now;
  const abs = Math.abs(diff);
  const totalSeconds = Math.floor(abs / 1000);
  const totalHours = Math.floor(totalSeconds / 3600);
  return {
    negative: diff < 0,
    days: Math.floor(totalSeconds / 86400),
    hours: totalHours,
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
    totalHours,
    totalMs: diff,
  };
}

/** "18h left" / "3 days left" / "1 day left" / "Overdue" */
export function formatTimeLeft(dueAt: number, now = Date.now()): string {
  const diff = dueAt - now;
  if (diff <= 0) return 'Overdue';
  if (diff < MS_DAY) {
    const h = Math.floor(diff / MS_HOUR);
    if (h < 1) return `${Math.max(1, Math.floor(diff / MS_MIN))}m left`;
    return `${h}h left`;
  }
  const days = Math.max(1, calendarDaysBetween(now, dueAt));
  return `${days} day${days === 1 ? '' : 's'} left`;
}

/** "18h 24m 10s" */
export function formatHMS(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${h}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

/** Combine a calendar day with an hour/minute. */
export function withTime(day: number | Date, hour: number, minute: number): number {
  const d = new Date(day);
  d.setHours(hour, minute, 0, 0);
  return d.getTime();
}

export function addDays(ts: number | Date, n: number): number {
  const d = new Date(ts);
  d.setDate(d.getDate() + n);
  return d.getTime();
}

/** Monday-first week containing `ts`. */
export function weekDays(ts: number | Date): Date[] {
  const d = startOfDay(ts);
  const mondayOffset = (d.getDay() + 6) % 7;
  const monday = new Date(d);
  monday.setDate(d.getDate() - mondayOffset);
  return Array.from({ length: 7 }, (_, i) => {
    const x = new Date(monday);
    x.setDate(monday.getDate() + i);
    return x;
  });
}

export type CalendarCell = { date: Date; inMonth: boolean };

/** 6-row-max Monday-first grid for a month (matches the Stitch calendar). */
export function monthGrid(year: number, month: number): CalendarCell[] {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: CalendarCell[] = [];
  for (let i = 0; i < offset; i++) {
    cells.push({ date: new Date(year, month, 1 - (offset - i)), inMonth: false });
  }
  for (let d = 1; d <= daysInMonth; d++) cells.push({ date: new Date(year, month, d), inMonth: true });
  let next = 1;
  while (cells.length % 7 !== 0) cells.push({ date: new Date(year, month + 1, next++), inMonth: false });
  return cells;
}
