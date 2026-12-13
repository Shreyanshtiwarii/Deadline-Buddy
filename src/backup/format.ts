import iconMap from '@/components/iconMap.json';
import type { AssignmentRow, SubjectRow, SubtaskRow } from '@/db/rows';
import { MAX_REMINDER_DAYS } from '@/constants/defaults';
import { sha256Hex } from './sha256';

/**
 * The on-disk backup format ("deadline-buddy-backup", version 1).
 *
 *   {
 *     "format": "deadline-buddy-backup",
 *     "formatVersion": 1,
 *     "appVersion": "1.0.0",
 *     "schemaVersion": 2,          // SQLite PRAGMA user_version the rows were read from
 *     "exportedAt": 1760000000000, // epoch ms
 *     "counts": { "subjects": 2, "assignments": 10, "subtasks": 31, "settings": 6 },
 *     "checksum": "<sha256 hex of JSON.stringify(data)>",
 *     "data": { "subjects": [...], "assignments": [...], "subtasks": [...], "settings": [{ "key", "value" }] }
 *   }
 *
 * Rows are the raw SQLite rows (snake_case, 0/1 booleans), so a backup is a faithful copy of the database.
 * Only user preferences are exported from `settings`; internal markers (demo seeded, permission prompted,
 * last backup time) stay on the device.
 */
export const BACKUP_FORMAT = 'deadline-buddy-backup';
export const BACKUP_FORMAT_VERSION = 1;
/** Refuse anything larger (a real backup of thousands of assignments is a few MB). */
export const MAX_BACKUP_BYTES = 25 * 1024 * 1024;

export interface SettingRow {
  key: string;
  value: string;
}

export interface BackupData {
  subjects: SubjectRow[];
  assignments: AssignmentRow[];
  subtasks: SubtaskRow[];
  settings: SettingRow[];
}

export interface BackupCounts {
  subjects: number;
  assignments: number;
  subtasks: number;
  settings: number;
}

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  formatVersion: number;
  appVersion: string;
  schemaVersion: number;
  exportedAt: number;
  counts: BackupCounts;
  checksum: string;
  data: BackupData;
}

export type BackupErrorCode =
  | 'empty'
  | 'too_large'
  | 'not_json'
  | 'not_a_backup'
  | 'newer_format'
  | 'newer_schema'
  | 'checksum_mismatch'
  | 'invalid_data'
  | 'restore_failed';

/** Thrown by restore; `message` is written for the user, `details` for the "what exactly is wrong" list. */
export class BackupError extends Error {
  constructor(
    public readonly code: BackupErrorCode,
    message: string,
    public readonly details: string[] = [],
  ) {
    super(message);
    this.name = 'BackupError';
  }
}

export type ValidationResult =
  | { ok: true; backup: BackupFile; warnings: string[] }
  | { ok: false; error: BackupError };

const TONES = ['primary', 'secondary', 'neutral'] as const;
const PRIORITIES = ['high', 'medium', 'normal'] as const;
const MAX_ISSUES = 25;
const MAX_TIME = 8_640_000_000_000_000; // largest valid JS Date
const DEFAULT_ICON = 'article';

export function backupFileName(date: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `deadline-buddy-backup-${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}-${p(date.getHours())}${p(date.getMinutes())}.json`;
}

export function checksumOf(data: BackupData): string {
  return sha256Hex(JSON.stringify(data));
}

export function buildBackup(data: BackupData, meta: { appVersion: string; schemaVersion: number; now: number }): BackupFile {
  return {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    appVersion: meta.appVersion,
    schemaVersion: meta.schemaVersion,
    exportedAt: meta.now,
    counts: { subjects: data.subjects.length, assignments: data.assignments.length, subtasks: data.subtasks.length, settings: data.settings.length },
    checksum: checksumOf(data),
    data,
  };
}

export function serializeBackup(backup: BackupFile): string {
  return JSON.stringify(backup, null, 2);
}

// ------------------------------------------------------------------ validation

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isInt = (v: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
const isBool01 = (v: unknown): v is 0 | 1 => v === 0 || v === 1;

class Issues {
  readonly list: string[] = [];
  total = 0;
  add(message: string) {
    this.total++;
    if (this.list.length < MAX_ISSUES) this.list.push(message);
  }
  get any() {
    return this.total > 0;
  }
  details(): string[] {
    return this.total > this.list.length ? [...this.list, `…and ${this.total - this.list.length} more.`] : this.list;
  }
}

/**
 * Parses and fully validates a backup file's text. Never throws. On success the returned rows are rebuilt
 * field by field (unknown fields dropped, unknown icon names replaced) and are safe to insert as they are.
 *
 * @param latestSchemaVersion the schema this build of the app understands (LATEST_SCHEMA_VERSION)
 * @param settingKeys the preference keys that may be restored
 */
export function validateBackupText(text: string, latestSchemaVersion: number, settingKeys: readonly string[]): ValidationResult {
  const fail = (code: BackupErrorCode, message: string, details: string[] = []): ValidationResult => ({ ok: false, error: new BackupError(code, message, details) });

  if (!text || !text.trim()) return fail('empty', 'This file is empty.');
  if (text.length > MAX_BACKUP_BYTES) return fail('too_large', `This file is larger than ${Math.round(MAX_BACKUP_BYTES / 1024 / 1024)} MB, so it is not a Deadline Buddy backup.`);

  let parsed: unknown;
  try {
    parsed = JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text);
  } catch {
    return fail('not_json', 'This file is not valid JSON. It may be damaged or cut off, or it is not a backup.');
  }

  if (!isObj(parsed) || parsed.format !== BACKUP_FORMAT) return fail('not_a_backup', 'This is not a Deadline Buddy backup file.');
  if (!isInt(parsed.formatVersion, 1)) return fail('not_a_backup', 'The backup header is missing or damaged.');
  if (parsed.formatVersion > BACKUP_FORMAT_VERSION) {
    return fail('newer_format', 'This backup was made by a newer version of Deadline Buddy. Update the app, then try again.');
  }
  if (!isInt(parsed.schemaVersion, 1)) return fail('not_a_backup', 'The backup header is missing its database version.');
  if (parsed.schemaVersion > latestSchemaVersion) {
    return fail('newer_schema', `This backup uses database version ${parsed.schemaVersion}, but this app only understands up to ${latestSchemaVersion}. Update the app, then try again.`);
  }
  if (!isInt(parsed.exportedAt, 0, MAX_TIME) || !isStr(parsed.appVersion) || !isObj(parsed.counts) || !isStr(parsed.checksum) || !isObj(parsed.data)) {
    return fail('not_a_backup', 'The backup header is missing or damaged.');
  }
  const d = parsed.data;
  if (!Array.isArray(d.subjects) || !Array.isArray(d.assignments) || !Array.isArray(d.subtasks) || !Array.isArray(d.settings)) {
    return fail('invalid_data', 'The backup is missing one of its data sections.');
  }

  // Integrity: detects truncation inside valid JSON, accidental edits and bit rot.
  const actual = sha256Hex(JSON.stringify(parsed.data));
  if (actual !== parsed.checksum.toLowerCase()) {
    return fail('checksum_mismatch', 'The backup failed its integrity check, so the file was changed or damaged after it was created. Nothing was restored.');
  }
  const counts = parsed.counts;
  const lens = { subjects: d.subjects.length, assignments: d.assignments.length, subtasks: d.subtasks.length, settings: d.settings.length };
  const mismatched = (Object.keys(lens) as (keyof typeof lens)[]).filter((k) => counts[k] !== lens[k]);
  if (mismatched.length) return fail('invalid_data', 'The record counts in the header do not match the data.', mismatched.map((k) => `${k}: header says ${String(counts[k])}, file has ${lens[k]}`));

  const issues = new Issues();
  const warnings: string[] = [];

  // subjects
  const subjects: SubjectRow[] = [];
  const subjectIds = new Set<string>();
  const subjectCodes = new Set<string>();
  d.subjects.forEach((raw, i) => {
    const at = `Subject #${i + 1}`;
    if (!isObj(raw)) return issues.add(`${at} is not an object.`);
    const { id, code, name, tone, created_at } = raw;
    if (!isStr(id) || !id) return issues.add(`${at}: id is missing.`);
    if (!isStr(code) || !code.trim()) return issues.add(`${at}: course code is missing.`);
    if (!isStr(name)) return issues.add(`${at}: name must be text.`);
    if (!TONES.includes(tone as never)) return issues.add(`${at}: unknown colour tone.`);
    if (!isInt(created_at, 0, MAX_TIME)) return issues.add(`${at}: created time is invalid.`);
    if (subjectIds.has(id)) return issues.add(`${at}: duplicate id "${id}".`);
    if (subjectCodes.has(code.toLowerCase())) return issues.add(`${at}: duplicate course code "${code}".`);
    subjectIds.add(id);
    subjectCodes.add(code.toLowerCase());
    subjects.push({ id, code, name, tone: tone as SubjectRow['tone'], created_at });
  });

  // assignments
  const assignments: AssignmentRow[] = [];
  const assignmentIds = new Set<string>();
  let iconsReplaced = 0;
  const knownIcon = (v: unknown): string => {
    if (isStr(v) && Object.prototype.hasOwnProperty.call(iconMap, v)) return v;
    iconsReplaced++;
    return DEFAULT_ICON;
  };
  d.assignments.forEach((raw, i) => {
    const at = `Assignment #${i + 1}`;
    if (!isObj(raw)) return issues.add(`${at} is not an object.`);
    const r = raw;
    const label = isStr(r.title) && r.title.trim() ? `${at} ("${r.title.trim().slice(0, 40)}")` : at;
    const problems: string[] = [];
    if (!isStr(r.id) || !r.id) problems.push('id is missing');
    if (!isStr(r.title) || !r.title.trim()) problems.push('title is empty');
    if (!isStr(r.subject_id) || !subjectIds.has(r.subject_id)) problems.push('refers to a subject that is not in the backup');
    if (!isStr(r.summary) || !isStr(r.description)) problems.push('summary/description must be text');
    if (!isInt(r.deadline, 0, MAX_TIME)) problems.push('deadline is invalid');
    if (!PRIORITIES.includes(r.priority as never)) problems.push('unknown priority');
    if (!isInt(r.reminder_days, 0, MAX_REMINDER_DAYS)) problems.push('reminder days out of range');
    if (!isInt(r.reminder_hour, 0, 23) || !isInt(r.reminder_minute, 0, 59)) problems.push('reminder time is invalid');
    if (!isBool01(r.reminder_enabled) || !isBool01(r.completed)) problems.push('on/off flags must be 0 or 1');
    if (!isStr(r.reminder_mode)) problems.push('reminder mode must be text');
    if (r.completed_at !== null && !isInt(r.completed_at, 0, MAX_TIME)) problems.push('completed time is invalid');
    if (!isInt(r.assigned_at, 0, MAX_TIME)) problems.push('assigned time is invalid');
    if (!isInt(r.progress, 0, 100)) problems.push('progress must be 0-100');
    if (typeof r.estimated_hours !== 'number' || !Number.isFinite(r.estimated_hours) || r.estimated_hours < 0) problems.push('estimated hours is invalid');
    if (!isStr(r.instructor) || !isStr(r.portal)) problems.push('instructor/portal must be text');
    if (r.section !== null && !isStr(r.section)) problems.push('section must be text or empty');
    if (!isInt(r.created_at, 0, MAX_TIME) || !isInt(r.updated_at, 0, MAX_TIME)) problems.push('created/updated time is invalid');
    if (problems.length === 0 && assignmentIds.has(r.id as string)) problems.push(`duplicate id "${String(r.id)}"`);
    if (problems.length) return issues.add(`${label}: ${problems.join('; ')}.`);

    assignmentIds.add(r.id as string);
    assignments.push({
      id: r.id as string,
      title: r.title as string,
      subject_id: r.subject_id as string,
      summary: r.summary as string,
      description: r.description as string,
      deadline: r.deadline as number,
      priority: r.priority as AssignmentRow['priority'],
      reminder_days: r.reminder_days as number,
      reminder_hour: r.reminder_hour as number,
      reminder_minute: r.reminder_minute as number,
      reminder_enabled: r.reminder_enabled as number,
      reminder_mode: r.reminder_mode as string,
      completed: r.completed as number,
      completed_at: (r.completed_at as number | null) ?? null,
      assigned_at: r.assigned_at as number,
      progress: r.progress as number,
      estimated_hours: r.estimated_hours as number,
      instructor: r.instructor as string,
      section: (r.section as string | null) ?? null,
      portal: r.portal as string,
      icon: knownIcon(r.icon),
      detail_icon: knownIcon(r.detail_icon),
      created_at: r.created_at as number,
      updated_at: r.updated_at as number,
    });
  });
  if (iconsReplaced) warnings.push(`${iconsReplaced} unknown icon${iconsReplaced === 1 ? ' was' : 's were'} replaced with the default icon.`);

  // subtasks
  const subtasks: SubtaskRow[] = [];
  const subtaskIds = new Set<string>();
  d.subtasks.forEach((raw, i) => {
    const at = `Subtask #${i + 1}`;
    if (!isObj(raw)) return issues.add(`${at} is not an object.`);
    const { id, assignment_id, title, done, position } = raw;
    if (!isStr(id) || !id) return issues.add(`${at}: id is missing.`);
    if (!isStr(assignment_id) || !assignmentIds.has(assignment_id)) return issues.add(`${at}: belongs to an assignment that is not in the backup.`);
    if (!isStr(title)) return issues.add(`${at}: title must be text.`);
    if (!isBool01(done)) return issues.add(`${at}: done must be 0 or 1.`);
    if (!isInt(position, 0, 1_000_000)) return issues.add(`${at}: position is invalid.`);
    if (subtaskIds.has(id)) return issues.add(`${at}: duplicate id "${id}".`);
    subtaskIds.add(id);
    subtasks.push({ id, assignment_id, title, done, position });
  });

  // settings (unknown keys are skipped, not an error: a newer build may have added more preferences)
  const settings: SettingRow[] = [];
  const seenKeys = new Set<string>();
  let skipped = 0;
  d.settings.forEach((raw, i) => {
    const at = `Setting #${i + 1}`;
    if (!isObj(raw) || !isStr(raw.key) || !isStr(raw.value)) return issues.add(`${at} must have a text key and value.`);
    if (!settingKeys.includes(raw.key)) {
      skipped++;
      return;
    }
    if (seenKeys.has(raw.key)) return issues.add(`${at}: duplicate key "${raw.key}".`);
    seenKeys.add(raw.key);
    settings.push({ key: raw.key, value: raw.value });
  });
  if (skipped) warnings.push(`${skipped} unrecognised preference${skipped === 1 ? ' was' : 's were'} ignored.`);

  if (issues.any) {
    return fail('invalid_data', `The backup contains ${issues.total} invalid record${issues.total === 1 ? '' : 's'}. Nothing was restored.`, issues.details());
  }

  const data: BackupData = { subjects, assignments, subtasks, settings };
  return {
    ok: true,
    warnings,
    backup: {
      format: BACKUP_FORMAT,
      formatVersion: parsed.formatVersion,
      appVersion: parsed.appVersion,
      schemaVersion: parsed.schemaVersion,
      exportedAt: parsed.exportedAt,
      counts: { subjects: subjects.length, assignments: assignments.length, subtasks: subtasks.length, settings: settings.length },
      checksum: checksumOf(data), // the sanitised rows, so the returned object is internally consistent
      data,
    },
  };
}
