import type { Assignment, Subject } from '@/types';
import { ReminderService } from '@/reminders/ReminderService';
import { runResume } from '@/reminders/resume';
import type { MissedReminder, PendingNativeAction, ReminderNative } from '@/reminders/types';
import { wallToEpoch } from './androidModel';

export const SUBJ = [{ id: 's', code: 'CS 101', name: 'x', tone: 'neutral' }] as Subject[];

export const mk = (id: string, dueAt: number, over: Partial<Assignment> = {}): Assignment =>
  ({ id, title: `Task ${id}`, subjectId: 's', dueAt, completed: false, reminder: { enabled: true, startDaysBefore: 4, hour: 20, minute: 0, mode: 'x' }, ...over }) as Assignment;

/** wall-clock helper: W('2026-06-15', 20, 0, zone) */
export const W = (date: string, h: number, m: number, zone: string) => wallToEpoch(date, h, m, zone);

export const hourIn = (epoch: number, zone: string) =>
  Number(new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', hour: '2-digit' }).format(new Date(epoch)));
export const dayIn = (epoch: number, zone: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(epoch));

/** The app side: the real ReminderService + real `runResume`, with the clock supplied by the test. */
export function makeApp<N extends ReminderNative & { now: number }>(native: N, cap = 200) {
  const svc = new ReminderService(native, cap);
  const state = { assignments: [] as Assignment[] };
  const events = { missed: [] as MissedReminder[][], actions: [] as PendingNativeAction[] };
  return {
    svc,
    state,
    events,
    /** debounced reconcile after a data change */
    sync: (force = false) => svc.reconcile(state.assignments, SUBJ, native.now, force),
    /** app launched / foregrounded */
    resume: () =>
      runResume(svc, { assignments: state.assignments, subjects: SUBJ, now: native.now }, {
        onMissed: (m) => events.missed.push(m),
        onAction: (a) => {
          events.actions.push(a);
          // like the real store, the new state is NOT visible to this resume call yet; it lands afterwards
          if (a.type === 'complete') setTimeout(() => { state.assignments = state.assignments.map((x) => (x.id === a.assignmentId ? { ...x, completed: true } : x)); }, 0);
        },
      }),
    complete: async (id: string) => {
      state.assignments = state.assignments.map((x) => (x.id === id ? { ...x, completed: true } : x));
      await svc.cancelForAssignment(id);
      await svc.reconcile(state.assignments, SUBJ, native.now);
    },
  };
}
