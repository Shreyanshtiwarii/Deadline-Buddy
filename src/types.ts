import type { IconName } from '@/components/Icon';

export type Priority = 'high' | 'medium' | 'normal';

export type Subject = {
  id: string;
  code: string; // "CS 452"
  name: string; // "Computer Science"
  /** Which tinted chip style the subject uses in lists (matches the Stitch variety). */
  tone: 'primary' | 'secondary' | 'neutral';
};

export type Subtask = {
  id: string;
  title: string;
  done: boolean;
};

export type ReminderConfig = {
  enabled: boolean; // push notification alarm
  startDaysBefore: number;
  hour: number; // 0-23
  minute: number;
  mode: string; // e.g. "Chime & Pulse"
};

export type Assignment = {
  id: string;
  title: string;
  subjectId: string;
  summary: string; // one-line summary shown on cards
  description: string; // description & rubric (supports `code` spans)
  icon: IconName;
  detailIcon: IconName;
  instructor: string;
  section?: string;
  portal: string;
  priority: Priority;
  /** epoch ms */
  assignedAt: number;
  dueAt: number;
  completed: boolean;
  completedAt?: number;
  subtasks: Subtask[];
  /** 0-100, drives the "Focus Velocity" ring */
  progress: number;
  estimatedHours: number;
  reminder: ReminderConfig;
};

export type AssignmentDraft = {
  title: string;
  subjectId: string;
  description: string;
  priority: Priority;
  dueAt: number;
  reminder: ReminderConfig;
};

export type ThemeSetting = 'light' | 'dark' | 'system';

/** User preferences persisted in the `settings` table. */
export type AppSettings = {
  reminderHour: number;
  reminderMinute: number;
  reminderIntervalDays: number;
  alarmSound: string;
  vibration: boolean;
  themeMode: ThemeSetting;
};

export type AssignmentFilter = 'all' | 'pending' | 'completed' | 'overdue';
export type AssignmentSort = 'deadline' | 'priority' | 'subject';

export type AssignmentQuery = {
  filter?: AssignmentFilter;
  /** Matches title, summary, subject code and subject name; every word must match. */
  search?: string;
  sort?: AssignmentSort;
  /** Reference time for "overdue" (epoch ms). Defaults to Date.now(). */
  now?: number;
  /** Always include these ids even if they no longer match the filter (keeps just-completed rows visible). */
  includeIds?: string[];
  limit?: number;
};

export type AssignmentCounts = { all: number; pending: number; completed: number; overdue: number };

export type StorageStats = {
  assignments: number;
  subtasks: number;
  subjects: number;
  sizeBytes: number;
  schemaVersion: number;
};
