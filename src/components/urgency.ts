import type { Assignment } from '@/types';
import { MS_DAY, MS_HOUR, calendarDaysBetween } from '@/utils/time';

export type Urgency = 'done' | 'overdue' | 'urgent' | 'soon' | 'later';

/** Drives the colour of the time-left badge: <24h urgent, <=3 calendar days soon, otherwise later. */
export function urgencyOf(a: Pick<Assignment, 'dueAt' | 'completed'>, now = Date.now()): Urgency {
  if (a.completed) return 'done';
  const diff = a.dueAt - now;
  if (diff <= 0) return 'overdue';
  if (diff < MS_DAY) return 'urgent';
  return calendarDaysBetween(now, a.dueAt) <= 3 ? 'soon' : 'later';
}

export function isWithinHours(dueAt: number, hours: number, now = Date.now()): boolean {
  return dueAt - now <= hours * MS_HOUR;
}
