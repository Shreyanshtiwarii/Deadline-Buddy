import type { Db } from '@/db/types';
import type { AppSettings, ThemeSetting } from '@/types';
import { ValidationError } from '@/domain/assignmentRules';
import {
  DEFAULT_ALARM_SOUND,
  DEFAULT_REMINDER_DAYS,
  DEFAULT_REMINDER_HOUR,
  DEFAULT_REMINDER_MINUTE,
  MAX_REMINDER_DAYS,
} from '@/constants/defaults';

export const DEFAULT_SETTINGS: AppSettings = {
  reminderHour: DEFAULT_REMINDER_HOUR,
  reminderMinute: DEFAULT_REMINDER_MINUTE,
  reminderIntervalDays: DEFAULT_REMINDER_DAYS,
  alarmSound: DEFAULT_ALARM_SOUND,
  vibration: true,
  themeMode: 'system',
};

const KEYS: Record<keyof AppSettings, string> = {
  reminderHour: 'reminder_hour',
  reminderMinute: 'reminder_minute',
  reminderIntervalDays: 'reminder_interval_days',
  alarmSound: 'alarm_sound',
  vibration: 'vibration',
  themeMode: 'theme_mode',
};

/** The preference keys in the `settings` table (internal flags such as `demo_seeded` are not listed). */
export const PREFERENCE_KEYS: readonly string[] = Object.values(KEYS);

const THEMES: ThemeSetting[] = ['light', 'dark', 'system'];
const int = (v: string | undefined, fallback: number, min: number, max: number) => {
  const n = Number(v);
  return v !== undefined && Number.isInteger(n) && n >= min && n <= max ? n : fallback;
};

/** Typed key/value preferences in the `settings` table. Missing or corrupt values fall back to defaults. */
export class SettingsService {
  constructor(private readonly db: Db) {}

  async load(): Promise<AppSettings> {
    const rows = await this.db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM settings');
    const m = new Map(rows.map((r) => [r.key, r.value]));
    const theme = m.get(KEYS.themeMode) as ThemeSetting | undefined;
    return {
      reminderHour: int(m.get(KEYS.reminderHour), DEFAULT_SETTINGS.reminderHour, 0, 23),
      reminderMinute: int(m.get(KEYS.reminderMinute), DEFAULT_SETTINGS.reminderMinute, 0, 59),
      reminderIntervalDays: int(m.get(KEYS.reminderIntervalDays), DEFAULT_SETTINGS.reminderIntervalDays, 0, MAX_REMINDER_DAYS),
      alarmSound: m.get(KEYS.alarmSound) || DEFAULT_SETTINGS.alarmSound,
      vibration: m.has(KEYS.vibration) ? m.get(KEYS.vibration) === '1' : DEFAULT_SETTINGS.vibration,
      themeMode: theme && THEMES.includes(theme) ? theme : DEFAULT_SETTINGS.themeMode,
    };
  }

  async update(patch: Partial<AppSettings>): Promise<AppSettings> {
    const issues: string[] = [];
    if (patch.reminderHour !== undefined && !(Number.isInteger(patch.reminderHour) && patch.reminderHour >= 0 && patch.reminderHour <= 23)) issues.push('Reminder hour must be 0-23.');
    if (patch.reminderMinute !== undefined && !(Number.isInteger(patch.reminderMinute) && patch.reminderMinute >= 0 && patch.reminderMinute <= 59)) issues.push('Reminder minute must be 0-59.');
    if (patch.reminderIntervalDays !== undefined && !(Number.isInteger(patch.reminderIntervalDays) && patch.reminderIntervalDays >= 0 && patch.reminderIntervalDays <= MAX_REMINDER_DAYS)) issues.push(`Reminder interval must be 0-${MAX_REMINDER_DAYS} days.`);
    if (patch.themeMode !== undefined && !THEMES.includes(patch.themeMode)) issues.push('Unknown theme.');
    if (issues.length) throw new ValidationError(issues);

    await this.db.withTransactionAsync(async () => {
      for (const [prop, value] of Object.entries(patch) as [keyof AppSettings, AppSettings[keyof AppSettings]][]) {
        if (value === undefined) continue;
        await this.set(KEYS[prop], typeof value === 'boolean' ? (value ? '1' : '0') : String(value));
      }
    });
    return this.load();
  }

  /**
   * Settings > Alert Time. Saves the new default time and, in the same transaction, moves every pending
   * assignment that was on the old default time to the new one (see `retimeDefaultReminders`). Assignments
   * with their own time keep it. Returns the saved settings and how many assignments moved.
   */
  async setDefaultReminderTime(hour: number, minute: number): Promise<{ settings: AppSettings; moved: number }> {
    const issues: string[] = [];
    if (!(Number.isInteger(hour) && hour >= 0 && hour <= 23)) issues.push('Reminder hour must be 0-23.');
    if (!(Number.isInteger(minute) && minute >= 0 && minute <= 59)) issues.push('Reminder minute must be 0-59.');
    if (issues.length) throw new ValidationError(issues);

    let moved = 0;
    await this.db.withTransactionAsync(async () => {
      const old = await this.load();
      await this.set(KEYS.reminderHour, String(hour));
      await this.set(KEYS.reminderMinute, String(minute));
      if (old.reminderHour === hour && old.reminderMinute === minute) return;
      const r = await this.db.runAsync(
        `UPDATE assignments SET reminder_hour = ?, reminder_minute = ?, updated_at = ?
          WHERE completed = 0 AND reminder_hour = ? AND reminder_minute = ?`,
        [hour, minute, Date.now(), old.reminderHour, old.reminderMinute],
      );
      moved = r.changes;
    });
    return { settings: await this.load(), moved };
  }

  /** Raw string flag, used for internal markers such as "demo data seeded". */
  async getFlag(key: string): Promise<string | null> {
    const r = await this.db.getFirstAsync<{ value: string }>('SELECT value FROM settings WHERE key = ?', [key]);
    return r?.value ?? null;
  }

  async setFlag(key: string, value: string): Promise<void> {
    await this.set(key, value);
  }

  private async set(key: string, value: string): Promise<void> {
    await this.db.runAsync('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', [key, value]);
  }
}
