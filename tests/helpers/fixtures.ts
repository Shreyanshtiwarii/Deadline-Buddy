import type { AssignmentDraft, Subject } from '@/types';
import { createServices, Services } from '@/services';
import { migrate } from '@/db/migrations';
import { openTestDb } from './nodeSqlite';

export const MS_DAY = 86_400_000;
export const NOW = new Date(2026, 5, 15, 12, 0, 0).getTime(); // Mon 15 Jun 2026, noon

export const CS: Subject = { id: 'cs101', code: 'CS101', name: 'Intro to CS', tone: 'primary' };
export const MA: Subject = { id: 'ma201', code: 'MA201', name: 'Linear Algebra', tone: 'secondary' };

export function draft(over: Partial<AssignmentDraft> = {}): AssignmentDraft {
  return {
    title: 'Problem Set 1',
    subjectId: CS.id,
    description: 'Chapters 1-3',
    priority: 'medium',
    dueAt: NOW + 2 * MS_DAY,
    reminder: { enabled: true, startDaysBefore: 4, hour: 20, minute: 0, mode: 'Chime & Pulse' },
    ...over,
  };
}

export async function freshServices(file = ':memory:'): Promise<Services & { close(): void }> {
  const db = openTestDb(file);
  await migrate(db);
  const services = createServices(db);
  await services.subjects.create(CS);
  await services.subjects.create(MA);
  return Object.assign(services, { close: () => db.close() });
}
