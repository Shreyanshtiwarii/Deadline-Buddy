import type { Assignment, Subject } from '@/types';
import type { ReminderSlot } from './types';

/** Daily reminders keep coming after the deadline until the assignment is completed, for this many days. */
export const OVERDUE_REMINDER_DAYS = 7;
/** A slot that was due this recently is still kept so a reconcile racing the alarm cannot cancel it. */
export const GRACE_MS = 2 * 60_000;
/** Platform limits: iOS allows 64 pending local notifications; Android allows ~500 alarms per app. */
export const MAX_SLOTS = { ios: 60, android: 200, default: 60 } as const;

const pad = (n: number) => String(n).padStart(2, '0');

/** Local calendar day as "YYYY-MM-DD". */
export const localDateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const slotId = (assignmentId: string, localDate: string) => `${assignmentId}@${localDate}`;

/**
 * Daily reminders for one assignment: every local day from `startDaysBefore` days before the deadline
 * day until the deadline day, then (while still not completed) `overdueDays` more days, each at
 * hour:minute **local wall-clock time**.
 *
 * Wall-clock times are built with the Date(y, m, d, h, min) constructor, so a DST change between two
 * reminders never shifts them to 7 or 9 PM. Only future slots (plus a tiny grace window) are returned.
 */
export function computeSlots(
  a: Pick<Assignment, 'id' | 'title' | 'dueAt' | 'completed' | 'reminder'>,
  subjectLabel: string,
  now: number,
  overdueDays = OVERDUE_REMINDER_DAYS,
): ReminderSlot[] {
  const r = a.reminder;
  if (a.completed || !r.enabled || !Number.isFinite(a.dueAt)) return [];
  const due = new Date(a.dueAt);
  const out: ReminderSlot[] = [];
  for (let k = -Math.max(0, r.startDaysBefore); k <= overdueDays; k++) {
    const at = new Date(due.getFullYear(), due.getMonth(), due.getDate() + k, r.hour, r.minute, 0, 0);
    const fireAt = at.getTime();
    if (fireAt <= now - GRACE_MS) continue;
    const localDate = localDateKey(at);
    out.push({
      id: slotId(a.id, localDate),
      assignmentId: a.id,
      title: a.title,
      subject: subjectLabel,
      fireAt,
      localDate,
      hour: at.getHours(),
      minute: at.getMinutes(),
      dueAt: a.dueAt,
      kind: fireAt >= a.dueAt ? 'overdue' : 'upcoming',
    });
  }
  return out;
}

/** Every slot for every pending assignment, soonest first, capped for the platform. */
export function buildSchedule(assignments: Assignment[], subjects: Subject[], now: number, cap: number = MAX_SLOTS.default): ReminderSlot[] {
  const codes = new Map(subjects.map((s) => [s.id, s.code]));
  const all = assignments.flatMap((a) => computeSlots(a, codes.get(a.subjectId) ?? '', now));
  all.sort((x, y) => x.fireAt - y.fireAt || (x.id < y.id ? -1 : 1));
  return all.slice(0, cap);
}
