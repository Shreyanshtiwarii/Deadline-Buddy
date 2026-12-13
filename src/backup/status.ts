import { MS_DAY, formatFullDate, formatTime, startOfDay } from '@/utils/time';

export const LAST_BACKUP_FLAG = 'last_backup_at';
/** After this many days without an export the Settings screen gently suggests one. */
export const BACKUP_NUDGE_DAYS = 14;
/** The "Undo restore" row stays available this long after a restore. */
export const UNDO_WINDOW_MS = MS_DAY;

export function parseTimestamp(flag: string | null): number | null {
  if (!flag) return null;
  const n = Number(flag);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** "Never", "Today, 4:01 PM", "Yesterday", "5 days ago", or a full date for older ones. Calendar-day based, not 24 h based. */
export function lastBackupLabel(lastAt: number | null, now = Date.now()): string {
  if (lastAt == null) return 'Never exported';
  const days = Math.round((startOfDay(now).getTime() - startOfDay(lastAt).getTime()) / MS_DAY);
  if (days <= 0) return `Today, ${formatTime(lastAt)}`;
  if (days === 1) return 'Yesterday';
  if (days < 30) return `${days} days ago`;
  return formatFullDate(lastAt);
}

/** True when there is data worth protecting and no recent export. */
export function needsBackupNudge(assignmentCount: number, lastAt: number | null, now = Date.now()): boolean {
  if (assignmentCount === 0) return false;
  return lastAt == null || now - lastAt > BACKUP_NUDGE_DAYS * MS_DAY;
}
