import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import type {
  AppSettings,
  Assignment,
  AssignmentCounts,
  AssignmentDraft,
  AssignmentQuery,
  StorageStats,
  Subject,
} from '@/types';
import { getServices } from '@/db/client';
import type { Services } from '@/services';
import type { BackupFile } from '@/backup/format';
import type { RestoreSummary } from '@/services/backupService';
import { DEFAULT_SETTINGS } from '@/services/settingsService';
import { reminders } from '@/reminders/native';
import { applyDraft, buildAssignment, buildSubject, retimeDefaultReminders, withCompleted, withSubtaskToggled } from '@/domain/assignmentRules';

export type Settings = AppSettings;

type AppStoreValue = {
  /** False until the database is opened, migrated and the first read finished. */
  ready: boolean;
  error: Error | null;
  /** Re-attempts opening the database after a startup failure. */
  retry: () => void;
  /** Set when a database write failed (the cache has been reloaded from SQLite). `id` changes per failure. */
  writeError: { id: number; message: string } | null;
  /** Bumps whenever the database content changed; query hooks re-run on it. */
  revision: number;
  assignments: Assignment[];
  subjects: Subject[];
  settings: Settings;
  getAssignment: (id: string) => Assignment | undefined;
  toggleComplete: (id: string) => boolean; // returns new completed state
  completeAssignment: (id: string) => void;
  toggleSubtask: (id: string, subtaskId: string) => void;
  addAssignment: (draft: AssignmentDraft) => string;
  updateAssignment: (id: string, draft: AssignmentDraft) => void;
  deleteAssignment: (id: string) => void;
  addSubject: (code: string, name: string) => string;
  clearCompleted: () => number;
  updateSettings: (patch: Partial<Settings>) => void;
  /**
   * Settings > Alert Time. Saves the new daily alert time and moves every pending assignment that was on the old
   * default time to it (their alarms are re-armed by the ReminderBridge). Returns how many assignments moved.
   */
  setDefaultReminderTime: (hour: number, minute: number) => number;
  /**
   * Replaces ALL data with a validated backup. Waits for pending writes, applies the backup atomically, then reloads the
   * cache and re-arms every reminder from the restored data. Rejects (data untouched) if anything goes wrong.
   */
  restoreBackup: (backup: BackupFile) => Promise<RestoreSummary>;
  /** Resolves once every queued write has reached SQLite (call before reading the database directly, e.g. for a backup). */
  flushWrites: () => Promise<void>;
  /** Direct access for hooks and tests; null until ready. */
  services: Services | null;
  /** Light impact haptic, respecting the "Vibration & Haptics" setting. */
  tap: () => void;
  success: () => void;
};

const AppStoreContext = createContext<AppStoreValue | null>(null);

export function AppStoreProvider({ children }: { children: React.ReactNode }) {
  const [services, setServices] = useState<Services | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [writeError, setWriteError] = useState<{ id: number; message: string } | null>(null);
  const [revision, setRevision] = useState(0);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);

  // Latest state for synchronous reads inside callbacks.
  const assignmentsRef = useRef(assignments);
  const subjectsRef = useRef(subjects);
  const settingsRef = useRef(settings);
  useLayoutEffect(() => {
    assignmentsRef.current = assignments;
    subjectsRef.current = subjects;
    settingsRef.current = settings;
  }, [assignments, subjects, settings]);

  const servicesRef = useRef<Services | null>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const pending = useRef(0);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);

  /** Replaces the in-memory cache with what is actually in SQLite. */
  const reload = useCallback(async (s: Services) => {
    const [a, subs, st] = await Promise.all([s.assignments.listAll(), s.subjects.list(), s.settings.load()]);
    if (!alive.current) return;
    setAssignments(a);
    setSubjects(subs);
    setSettings(st);
    setRevision((r) => r + 1);
  }, []);

  /** Serialises writes; when the queue drains the cache is re-read so UI == DB. */
  const enqueue = useCallback(
    (job: (s: Services) => Promise<unknown>) => {
      const s = servicesRef.current;
      if (!s) return;
      pending.current += 1;
      queue.current = queue.current
        .then(() => job(s))
        .then(() => undefined, (e) => {
          console.warn('[db] write failed', e);
          if (alive.current) setWriteError({ id: Date.now(), message: e instanceof Error ? e.message : String(e) });
        })
        .then(async () => {
          pending.current -= 1;
          if (pending.current === 0) await reload(s).catch((e) => console.warn('[db] reload failed', e));
        });
    },
    [reload],
  );

  useEffect(() => {
    let cancelled = false;
    getServices()
      .then(async (s) => {
        servicesRef.current = s;
        await reload(s);
        if (!cancelled) setServices(s);
      })
      .catch((e) => !cancelled && setError(e instanceof Error ? e : new Error(String(e))));
    return () => { cancelled = true; };
  }, [reload, attempt]);

  const tap = useCallback(() => {
    if (!settings.vibration || Platform.OS === 'web') return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  }, [settings.vibration]);

  const success = useCallback(() => {
    if (!settings.vibration || Platform.OS === 'web') return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }, [settings.vibration]);

  const getAssignment = useCallback((id: string) => assignments.find((a) => a.id === id), [assignments]);

  /** Applies `change` to one assignment optimistically and persists the same change. */
  const mutate = useCallback(
    (id: string, change: (a: Assignment) => Assignment, persist: (s: Services) => Promise<unknown>) => {
      setAssignments((prev) => prev.map((a) => (a.id === id ? change(a) : a)));
      enqueue(persist);
    },
    [enqueue],
  );

  const toggleComplete = useCallback(
    (id: string) => {
      const current = assignmentsRef.current.find((a) => a.id === id);
      if (!current) return false;
      const next = !current.completed;
      const now = Date.now();
      mutate(id, (a) => withCompleted(a, next, now), (s) => s.assignments.setCompleted(id, next, now));
      if (next) reminders.cancelForAssignment(id).catch(() => {}); // completing stops every future reminder at once
      return next;
    },
    [mutate],
  );

  const completeAssignment = useCallback(
    (id: string) => {
      const now = Date.now();
      mutate(id, (a) => withCompleted(a, true, now), (s) => s.assignments.setCompleted(id, true, now));
      reminders.cancelForAssignment(id).catch(() => {});
    },
    [mutate],
  );

  const toggleSubtask = useCallback(
    (id: string, subtaskId: string) => mutate(id, (a) => withSubtaskToggled(a, subtaskId), (s) => s.assignments.toggleSubtask(id, subtaskId)),
    [mutate],
  );

  const addAssignment = useCallback(
    (draft: AssignmentDraft) => {
      const created = buildAssignment(draft);
      setAssignments((prev) => [created, ...prev]);
      enqueue((s) => s.assignments.insert(created, draft));
      return created.id;
    },
    [enqueue],
  );

  const updateAssignment = useCallback(
    (id: string, draft: AssignmentDraft) => mutate(id, (a) => applyDraft(a, draft), (s) => s.assignments.update(id, draft)),
    [mutate],
  );

  const deleteAssignment = useCallback(
    (id: string) => {
      setAssignments((prev) => prev.filter((a) => a.id !== id));
      enqueue((s) => s.assignments.remove(id));
      reminders.cancelForAssignment(id).catch(() => {});
    },
    [enqueue],
  );

  const addSubject = useCallback(
    (code: string, name: string) => {
      const existing = subjectsRef.current.find((s) => s.code.toLowerCase() === code.trim().toLowerCase());
      if (existing) return existing.id;
      const subject = buildSubject(code, name, subjectsRef.current);
      if (!subject) return '';
      setSubjects((prev) => [...prev, subject]);
      enqueue((s) => s.subjects.create(subject));
      return subject.id;
    },
    [enqueue],
  );

  const clearCompleted = useCallback(() => {
    const count = assignmentsRef.current.filter((a) => a.completed).length;
    setAssignments((prev) => prev.filter((a) => !a.completed));
    enqueue((s) => s.assignments.removeCompleted());
    return count;
  }, [enqueue]);

  const setDefaultReminderTime = useCallback(
    (hour: number, minute: number) => {
      const old = settingsRef.current;
      const from = { hour: old.reminderHour, minute: old.reminderMinute };
      const before = assignmentsRef.current;
      const after = retimeDefaultReminders(before, from, { hour, minute });
      const moved = after === before ? 0 : after.filter((a, i) => a !== before[i]).length;
      const nextSettings = { ...old, reminderHour: hour, reminderMinute: minute };
      // Refs first, so a second change before the next render starts from this one.
      settingsRef.current = nextSettings;
      assignmentsRef.current = after;
      setSettings(nextSettings);
      if (after !== before) setAssignments(after);
      enqueue((s) => s.settings.setDefaultReminderTime(hour, minute));
      return moved;
    },
    [enqueue],
  );

  const updateSettings = useCallback(
    (patch: Partial<Settings>) => {
      const { reminderHour, reminderMinute, ...rest } = patch;
      if (reminderHour !== undefined || reminderMinute !== undefined) {
        // The alert time also moves assignments, so it always goes through setDefaultReminderTime.
        setDefaultReminderTime(reminderHour ?? settingsRef.current.reminderHour, reminderMinute ?? settingsRef.current.reminderMinute);
      }
      if (Object.keys(rest).length === 0) return;
      setSettings((s) => ({ ...s, ...rest }));
      enqueue((s) => s.settings.update(rest));
    },
    [enqueue, setDefaultReminderTime],
  );

  const flushWrites = useCallback(() => queue.current, []);

  const retry = useCallback(() => {
    setError(null);
    setAttempt((n) => n + 1);
  }, []);

  const restoreBackup = useCallback(
    async (backup: BackupFile) => {
      const s = servicesRef.current;
      if (!s) throw new Error('The database is not ready yet.');
      // Join the serial write queue so no edit can run in the middle of (or reorder around) the restore.
      pending.current += 1;
      const run = queue.current.then(() => s.backup.restore(backup));
      queue.current = run.then(() => undefined, () => undefined);
      try {
        const summary = await run;
        // Old alarms belong to the old data: drop them all, the bridge re-arms from the restored assignments.
        await reminders.cancelAll().catch((e) => console.warn('[reminders] cancelAll after restore failed', e));
        return summary;
      } finally {
        pending.current -= 1;
        await reload(s).catch((e) => console.warn('[db] reload after restore failed', e));
      }
    },
    [reload],
  );

  const value = useMemo<AppStoreValue>(
    () => ({
      ready: services !== null,
      error,
      retry,
      writeError,
      revision,
      assignments,
      subjects,
      settings,
      services,
      getAssignment,
      toggleComplete,
      completeAssignment,
      toggleSubtask,
      addAssignment,
      updateAssignment,
      deleteAssignment,
      addSubject,
      clearCompleted,
      updateSettings,
      setDefaultReminderTime,
      restoreBackup,
      flushWrites,
      tap,
      success,
    }),
    [services, error, retry, writeError, revision, assignments, subjects, settings, getAssignment, toggleComplete, completeAssignment, toggleSubtask, addAssignment, updateAssignment, deleteAssignment, addSubject, clearCompleted, updateSettings, setDefaultReminderTime, restoreBackup, flushWrites, tap, success],
  );

  return <AppStoreContext.Provider value={value}>{children}</AppStoreContext.Provider>;
}

export function useAppStore(): AppStoreValue {
  const ctx = useContext(AppStoreContext);
  if (!ctx) throw new Error('useAppStore must be used inside <AppStoreProvider>');
  return ctx;
}

/** Runs a SQLite read and re-runs it when the database changes or `deps` change. Keeps the last result while reloading. */
function useDbQuery<T>(read: (s: Services) => Promise<T>, initial: T, deps: React.DependencyList): T {
  const { services, revision } = useAppStore();
  const [data, setData] = useState<T>(initial);
  const seq = useRef(0);
  useEffect(() => {
    if (!services) return;
    const mine = ++seq.current;
    read(services)
      .then((r) => { if (mine === seq.current) setData(r); })
      .catch((e) => console.warn('[db] query failed', e));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [services, revision, ...deps]);
  return data;
}

const EMPTY: Assignment[] = [];
const NO_COUNTS: AssignmentCounts = { all: 0, pending: 0, completed: 0, overdue: 0 };

/** Filter + search + sort, executed in SQLite. */
export function useAssignmentQuery(q: AssignmentQuery): Assignment[] {
  return useDbQuery((s) => s.assignments.list(q), EMPTY, [q.filter, q.search, q.sort, q.now, q.limit, (q.includeIds ?? []).join(',')]);
}

export function useAssignmentCounts(now: number): AssignmentCounts {
  return useDbQuery((s) => s.assignments.counts(now), NO_COUNTS, [now]);
}

/** Calendar range: everything due in [from, to). */
export function useAssignmentsBetween(from: number, to: number): Assignment[] {
  return useDbQuery((s) => s.assignments.listDueBetween(from, to), EMPTY, [from, to]);
}

export function useNextDueAfter(ts: number): Assignment | null {
  return useDbQuery((s) => s.assignments.nextDueAfter(ts), null as Assignment | null, [ts]);
}

export function useStorageStats(): StorageStats | null {
  return useDbQuery((s) => s.info.stats(), null as StorageStats | null, []);
}
