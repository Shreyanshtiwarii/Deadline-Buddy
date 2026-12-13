import { SUBJECTS, createMockAssignments } from '@/data/mockData';
import type { Services } from '@/services';

/**
 * Demo assignments are OFF by default so a real install starts empty (subjects are still created so the Add form works).
 * Set EXPO_PUBLIC_SEED_DEMO_DATA=true when starting / building to get the demo dataset (screenshots, QA).
 */
export const SEED_DEMO_DATA = process.env.EXPO_PUBLIC_SEED_DEMO_DATA === 'true';
const SEEDED_FLAG = 'demo_seeded';

/**
 * First launch only: inserts the starter subjects and (optionally) the demo assignments from
 * data/mockData.ts. A flag in `settings` ensures it never runs twice, so deleting everything
 * later does not bring the demo data back.
 */
export async function seedIfNeeded(services: Services, now = Date.now(), demo = SEED_DEMO_DATA): Promise<boolean> {
  if (await services.settings.getFlag(SEEDED_FLAG)) return false;
  await services.db.withTransactionAsync(async () => {
    for (const s of SUBJECTS) await services.subjects.create(s);
    if (demo) for (const a of createMockAssignments(now)) await services.assignments.insert(a);
    await services.settings.setFlag(SEEDED_FLAG, String(now));
  });
  return true;
}
