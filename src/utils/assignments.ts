import type { Assignment, Priority, Subject } from '@/types';
import { MS_DAY, calendarDaysBetween, isSameDay, startOfDay, weekDays } from './time';

export const PRIORITY_RANK: Record<Priority, number> = { high: 0, medium: 1, normal: 2 };

export const PRIORITY_LABEL: Record<Priority, string> = {
  high: 'High',
  medium: 'Medium',
  normal: 'Normal',
};

export function pendingSorted(list: Assignment[]): Assignment[] {
  return list.filter((a) => !a.completed).sort((a, b) => a.dueAt - b.dueAt);
}

export function isOverdue(a: Assignment, now = Date.now()): boolean {
  return !a.completed && a.dueAt < now;
}

/** Pending assignments due within the next 24 hours. */
export function urgentCount(list: Assignment[], now = Date.now()): number {
  return list.filter((a) => !a.completed && a.dueAt >= now && a.dueAt - now < MS_DAY).length;
}

export function subtaskProgress(a: Assignment): { done: number; total: number } {
  return { done: a.subtasks.filter((s) => s.done).length, total: a.subtasks.length };
}

/** Elapsed share of the assignment window (assigned -> due), 0-100. */
export function elapsedPercent(a: Assignment, now = Date.now()): number {
  const total = a.dueAt - a.assignedAt;
  if (total <= 0) return 100;
  return Math.min(100, Math.max(0, Math.round(((now - a.assignedAt) / total) * 100)));
}

/** Hours left before the due date once the estimated remaining work is subtracted. */
export function reserveHours(a: Assignment, now = Date.now()): number {
  const { done, total } = subtaskProgress(a);
  const remainingWork = total === 0 ? a.estimatedHours : a.estimatedHours * ((total - done) / total);
  return Math.max(0, Math.round((a.dueAt - now) / 3_600_000 - remainingWork));
}

export function subjectOf(subjects: Subject[], id: string): Subject {
  return subjects.find((s) => s.id === id) ?? { id, code: id.toUpperCase(), name: '', tone: 'neutral' };
}

const LOAD_WEIGHT: Record<Priority, number> = { high: 3, medium: 2, normal: 1.2 };

export type WeekLoadDay = {
  date: Date;
  letter: string;
  load: number;
  isToday: boolean;
  isPeak: boolean;
};

/** Weekly load radar for the dashboard: workload per day of the current week. */
export function weeklyLoad(list: Assignment[], now = Date.now()): { days: WeekLoadDay[]; peak?: Assignment } {
  const week = weekDays(now);
  const pending = list.filter((a) => !a.completed);
  const letters = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const days: WeekLoadDay[] = week.map((date, i) => {
    const items = pending.filter((a) => isSameDay(a.dueAt, date));
    const load = 0.6 + items.reduce((n, a) => n + LOAD_WEIGHT[a.priority], 0);
    return { date, letter: letters[i], load, isToday: isSameDay(date, now), isPeak: false };
  });
  const max = Math.max(...days.map((d) => d.load));
  const peakDay = days.find((d) => d.load === max && d.load > 1);
  if (peakDay) peakDay.isPeak = true;
  const peak = peakDay
    ? pending.filter((a) => isSameDay(a.dueAt, peakDay.date)).sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority])[0]
    : undefined;
  return { days, peak };
}

export function assignmentsOnDay(list: Assignment[], day: Date): Assignment[] {
  return list.filter((a) => isSameDay(a.dueAt, day)).sort((a, b) => a.dueAt - b.dueAt);
}

/** Next pending assignment due after the end of `day`. */
export function nextAfterDay(list: Assignment[], day: Date): Assignment | undefined {
  const end = startOfDay(day).getTime() + MS_DAY;
  return list.filter((a) => !a.completed && a.dueAt >= end).sort((a, b) => a.dueAt - b.dueAt)[0];
}

export function daysUntil(ts: number, now = Date.now()): number {
  return calendarDaysBetween(now, ts);
}

/**
 * Share (0-100, rounded) of completed assignments that were finished on or before their due time.
 * Only tasks with a recorded completion time count. Returns null when there is nothing to measure,
 * so the UI can hide the insight instead of showing a made-up number.
 */
export function onTimeCompletionRate(list: Assignment[]): { percent: number; onTime: number; total: number } | null {
  const done = list.filter((a) => a.completed && typeof a.completedAt === 'number');
  if (done.length === 0) return null;
  const onTime = done.filter((a) => (a.completedAt as number) <= a.dueAt).length;
  return { percent: Math.round((onTime / done.length) * 100), onTime, total: done.length };
}
