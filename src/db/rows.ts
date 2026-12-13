import type { IconName } from '@/components/Icon';
import type { Assignment, Priority, Subject, Subtask } from '@/types';

/** Raw SQLite rows (snake_case, 0/1 booleans, nullable columns). */
export interface SubjectRow {
  id: string;
  code: string;
  name: string;
  tone: Subject['tone'];
  created_at: number;
}

export interface AssignmentRow {
  id: string;
  title: string;
  subject_id: string;
  summary: string;
  description: string;
  deadline: number;
  priority: Priority;
  reminder_days: number;
  reminder_hour: number;
  reminder_minute: number;
  reminder_enabled: number;
  reminder_mode: string;
  completed: number;
  completed_at: number | null;
  assigned_at: number;
  progress: number;
  estimated_hours: number;
  instructor: string;
  section: string | null;
  portal: string;
  icon: string;
  detail_icon: string;
  created_at: number;
  updated_at: number;
}

export interface SubtaskRow {
  id: string;
  assignment_id: string;
  title: string;
  done: number;
  position: number;
}

export const toSubject = (r: SubjectRow): Subject => ({ id: r.id, code: r.code, name: r.name, tone: r.tone });

export const toSubtask = (r: SubtaskRow): Subtask => ({ id: r.id, title: r.title, done: r.done === 1 });

export function toAssignment(r: AssignmentRow, subtasks: Subtask[]): Assignment {
  return {
    id: r.id,
    title: r.title,
    subjectId: r.subject_id,
    summary: r.summary,
    description: r.description,
    icon: r.icon as IconName,
    detailIcon: r.detail_icon as IconName,
    instructor: r.instructor,
    section: r.section ?? undefined,
    portal: r.portal,
    priority: r.priority,
    assignedAt: r.assigned_at,
    dueAt: r.deadline,
    completed: r.completed === 1,
    completedAt: r.completed_at ?? undefined,
    subtasks,
    progress: r.progress,
    estimatedHours: r.estimated_hours,
    reminder: {
      enabled: r.reminder_enabled === 1,
      startDaysBefore: r.reminder_days,
      hour: r.reminder_hour,
      minute: r.reminder_minute,
      mode: r.reminder_mode,
    },
  };
}
