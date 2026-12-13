import { useEffect, useLayoutEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useRouter } from 'expo-router';
import { useAppStore } from '@/store/AppStore';
import { useToast } from '@/components/Toast';
import { nativeAvailable, reminders, requestNotificationPermission } from './native';
import { runResume } from './resume';

const DEBOUNCE_MS = 150;
const PROMPTED_FLAG = 'notification_permission_prompted';

/**
 * Renders nothing. Keeps the OS alarm schedule in sync with the database:
 *  - on launch and whenever the app returns to the foreground: `runResume` (missed reminders, iOS notification
 *    actions, forced reconcile);
 *  - whenever assignments change (add / edit / complete / delete): debounced reconcile;
 *  - whenever a database write fails: tells the user (the store has already reloaded the true state).
 */
export function ReminderBridge() {
  const { ready, assignments, subjects, services, completeAssignment, writeError } = useAppStore();
  const toast = useToast();
  const router = useRouter();

  // Everything the long-lived callbacks need lives in a ref, so their identity never changes and the
  // launch / foreground effects below run exactly once per real trigger.
  const live = useRef({ assignments, subjects, completeAssignment, toast, router });
  useLayoutEffect(() => {
    live.current = { assignments, subjects, completeAssignment, toast, router };
  });

  const resumeRef = useRef(() => runResume(reminders, { assignments: live.current.assignments, subjects: live.current.subjects }, {
    onMissed: (m) => live.current.toast.show(`${m.length} reminder${m.length === 1 ? '' : 's'} fired while the app was closed`, { icon: 'notifications_active' }),
    onAction: (a) => {
      if (a.type === 'complete') live.current.completeAssignment(a.assignmentId);
      else live.current.router.push({ pathname: '/assignment/[id]', params: { id: a.assignmentId } });
    },
  }).catch((e) => console.warn('[reminders] resume failed', e)));

  // Launch: ask for notification permission once, then resume.
  useEffect(() => {
    if (!ready || !services || !nativeAvailable) return;
    (async () => {
      if (!(await services.settings.getFlag(PROMPTED_FLAG))) {
        await services.settings.setFlag(PROMPTED_FLAG, '1');
        const status = await reminders.getPermissionStatus();
        if (status.notifications !== 'granted') await requestNotificationPermission();
      }
      await resumeRef.current();
    })().catch((e) => console.warn('[reminders] startup failed', e));
  }, [ready, services]);

  // Foreground.
  useEffect(() => {
    if (!ready || !nativeAvailable) return;
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') resumeRef.current();
    });
    return () => sub.remove();
  }, [ready]);

  // Data changes.
  useEffect(() => {
    if (!ready || !nativeAvailable) return;
    const t = setTimeout(() => {
      reminders.reconcile(assignments, subjects).catch((e) => console.warn('[reminders] reconcile failed', e));
    }, DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [ready, assignments, subjects]);

  // Failed writes.
  useEffect(() => {
    if (writeError) toast.show("Couldn't save that change. Your data was reloaded.", { icon: 'info' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [writeError?.id]);

  return null;
}
