import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db';
import { loadLiftData } from '../../data/lift';
import type { LiftData } from '../../data/liftContext';
import type { StretchSession, WeekPlan } from '../../data/schemas';

export interface ProgressData {
  lift: LiftData;
  stretchSessions: StretchSession[];
  weekPlans: WeekPlan[];
}

/** Live read of everything the Progress tab shows. Undefined while it first loads. */
export function useProgressData(): ProgressData | undefined {
  return useLiveQuery(async () => {
    const [lift, stretchSessions, weekPlans] = await Promise.all([
      loadLiftData(),
      db.stretchSessions.toArray(),
      db.weekPlans.toArray(),
    ]);
    return { lift, stretchSessions, weekPlans };
  }, []);
}
