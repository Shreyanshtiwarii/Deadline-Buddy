import type { Assignment, Subject } from '@/types';
import type { ReminderService } from './ReminderService';
import type { MissedReminder, PendingNativeAction } from './types';

export interface ResumeHandlers {
  onMissed?: (missed: MissedReminder[]) => void;
  onAction?: (action: PendingNativeAction) => void;
}

/**
 * What runs whenever the app starts or returns to the foreground, in this order:
 *  1. collect reminders that should have rung while the app / device was off (must precede step 4,
 *     because reconcile prunes slots that are already in the past);
 *  2. apply actions taken on notifications while the app was closed (iOS Mark Done / open);
 *  3. force a full reconcile: the OS may have dropped alarms (force-stop, permission change, time change).
 * Errors in 1-2 never prevent step 3.
 */
export async function runResume(
  service: ReminderService,
  state: { assignments: Assignment[]; subjects: Subject[]; now?: number },
  handlers: ResumeHandlers = {},
): Promise<void> {
  try {
    const missed = await service.recoverMissed();
    if (missed.length) {
      handlers.onMissed?.(missed);
      await service.acknowledgeMissed(missed.map((m) => m.slotId));
    }
  } catch (e) {
    console.warn('[reminders] recoverMissed failed', e);
  }
  // Assignments completed from a notification are not in `state` yet (the store updates asynchronously), so treat
  // them as completed here; otherwise this reconcile would re-create the reminders that Mark Done just removed.
  const completedByAction = new Set<string>();
  try {
    for (const action of await service.consumePendingActions()) {
      if (action.type === 'complete') completedByAction.add(action.assignmentId);
      handlers.onAction?.(action);
    }
  } catch (e) {
    console.warn('[reminders] consumePendingActions failed', e);
  }
  const assignments = completedByAction.size ? state.assignments.map((a) => (completedByAction.has(a.id) ? { ...a, completed: true } : a)) : state.assignments;
  await service.reconcile(assignments, state.subjects, state.now ?? Date.now(), true);
}
