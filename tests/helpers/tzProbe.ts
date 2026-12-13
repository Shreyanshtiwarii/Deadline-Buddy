// Run under a given TZ by tests/reminderTimezones.test.ts. Prints the reminder wall-clock times as JSON.
import { computeSlots } from '@/reminders/slots';
import type { Assignment } from '@/types';

const [y, m, d, h, min, startDays] = process.argv.slice(2).map(Number);
const due = new Date(y, m - 1, d, h, min).getTime();
const a = { id: 'a', title: 't', dueAt: due, completed: false, reminder: { enabled: true, startDaysBefore: startDays, hour: 20, minute: 0, mode: 'x' } } as Assignment;
const slots = computeSlots(a, '', new Date(y, m - 1, d - 30).getTime());
console.log(JSON.stringify({
  tz: process.env.TZ,
  upcoming: slots.filter((s) => s.kind === 'upcoming').map((s) => ({ day: s.localDate, hour: new Date(s.fireAt).getHours(), minute: new Date(s.fireAt).getMinutes(), gapH: 0, fireAt: s.fireAt })),
}));
