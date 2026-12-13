import type { Assignment, AssignmentDraft, Subject } from '@/types';
import { DEFAULT_REMINDER_DAYS, MAX_REMINDER_DAYS } from '@/constants/defaults';

/** Thrown by the services when input fails validation. */
export class ValidationError extends Error {
  constructor(public readonly issues: string[]) {
    super(issues.join(' '));
    this.name = 'ValidationError';
  }
}

let counter = 0;
/** Collision-resistant client-side id, e.g. "a_lq3k1x9f2k". Generated synchronously so the UI can navigate straight away. */
export function newId(prefix = 'a'): string {
  counter = (counter + 1) % 1296;
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function validateDraft(draft: AssignmentDraft): string[] {
  const issues: string[] = [];
  if (!draft.title.trim()) issues.push('Title is required.');
  if (!draft.subjectId) issues.push('Subject is required.');
  if (!Number.isFinite(draft.dueAt)) issues.push('Deadline is invalid.');
  const r = draft.reminder;
  if (!Number.isInteger(r.startDaysBefore) || r.startDaysBefore < 0 || r.startDaysBefore > MAX_REMINDER_DAYS) {
    issues.push(`Reminder days must be between 0 and ${MAX_REMINDER_DAYS}.`);
  }
  if (!Number.isInteger(r.hour) || r.hour < 0 || r.hour > 23 || !Number.isInteger(r.minute) || r.minute < 0 || r.minute > 59) {
    issues.push('Reminder time is invalid.');
  }
  return issues;
}

const firstLine = (text: string) => text.trim().split('\n')[0].slice(0, 90);

/** A brand-new assignment from the Add form. Everything the form does not ask for gets a sensible default. */
export function buildAssignment(draft: AssignmentDraft, opts: { id?: string; now?: number } = {}): Assignment {
  const now = opts.now ?? Date.now();
  return {
    id: opts.id ?? newId('a'),
    title: draft.title.trim(),
    subjectId: draft.subjectId,
    summary: firstLine(draft.description) || 'No notes added yet.',
    description: draft.description.trim() || 'No notes added yet.',
    icon: 'article',
    detailIcon: 'article',
    instructor: 'Instructor TBD',
    portal: 'Submission portal not set',
    priority: draft.priority,
    assignedAt: now,
    dueAt: draft.dueAt,
    completed: false,
    progress: 0,
    estimatedHours: 6,
    subtasks: [],
    reminder: { ...draft.reminder, startDaysBefore: draft.reminder.startDaysBefore ?? DEFAULT_REMINDER_DAYS },
  };
}

/** The Edit form: replaces the editable fields and leaves everything else (subtasks, progress...) alone. */
export function applyDraft(a: Assignment, draft: AssignmentDraft): Assignment {
  return {
    ...a,
    title: draft.title.trim(),
    subjectId: draft.subjectId,
    description: draft.description.trim() || a.description,
    summary: firstLine(draft.description) || a.summary,
    priority: draft.priority,
    dueAt: draft.dueAt,
    reminder: { ...draft.reminder },
  };
}

/** Completing ticks every subtask and sets progress to 100. Un-completing keeps the ticks (history is not lost). */
export function withCompleted(a: Assignment, completed: boolean, now = Date.now()): Assignment {
  if (completed) {
    return { ...a, completed: true, completedAt: now, progress: 100, subtasks: a.subtasks.map((s) => ({ ...s, done: true })) };
  }
  return { ...a, completed: false, completedAt: undefined };
}

export function withSubtaskToggled(a: Assignment, subtaskId: string): Assignment {
  const subtasks = a.subtasks.map((s) => (s.id === subtaskId ? { ...s, done: !s.done } : s));
  const done = subtasks.filter((s) => s.done).length;
  return { ...a, subtasks, progress: subtasks.length ? Math.round((done / subtasks.length) * 100) : a.progress };
}

/** "PHY 101" -> "phy101". Falls back to a generated id when nothing usable is left. */
export function subjectIdFromCode(code: string): string {
  return code.toLowerCase().replace(/[^a-z0-9]/g, '') || newId('s');
}

/** Builds the Subject for the "+ Subject" dialog, or undefined if that code already exists. */
export function buildSubject(code: string, name: string, existing: Subject[]): Subject | undefined {
  const clean = code.trim().toUpperCase();
  if (!clean) throw new ValidationError(['Course code is required.']);
  if (existing.some((s) => s.code.toLowerCase() === clean.toLowerCase())) return undefined;
  let id = subjectIdFromCode(clean);
  if (existing.some((s) => s.id === id)) id = newId('s'); // "A-B" and "AB" slug to the same id
  return { id, code: clean, name: name.trim(), tone: existing.length % 2 ? 'secondary' : 'neutral' };
}

export type ClockTime = { hour: number; minute: number };

/**
 * Changing the alert time in Settings moves every pending assignment that is still on the old default time
 * to the new one. Assignments given their own time in the Add / Edit form keep it, and finished ones are left
 * as they were. Returns the same array (no copy) when nothing moves.
 */
export function retimeDefaultReminders(assignments: Assignment[], from: ClockTime, to: ClockTime): Assignment[] {
  if (from.hour === to.hour && from.minute === to.minute) return assignments;
  let moved = false;
  const next = assignments.map((a) => {
    if (!followsDefaultTime(a, from)) return a;
    moved = true;
    return { ...a, reminder: { ...a.reminder, hour: to.hour, minute: to.minute } };
  });
  return moved ? next : assignments;
}

/** True when this assignment uses the default alert time `def` (and would move with it). */
export function followsDefaultTime(a: Pick<Assignment, 'completed' | 'reminder'>, def: ClockTime): boolean {
  return !a.completed && a.reminder.hour === def.hour && a.reminder.minute === def.minute;
}
