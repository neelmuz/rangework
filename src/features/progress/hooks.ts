import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db';
import { loadLiftData } from '../../data/lift';
import type { LiftData } from '../../data/liftContext';
import type {
  CheckIn,
  Profile,
  StretchFeedback,
  StretchSession,
  WeekPlan,
} from '../../data/schemas';
import { getMeta, getProfile } from '../../data/repos';
import type { Meta } from '../../data/schemas';

export interface ProgressData {
  lift: LiftData;
  stretchSessions: StretchSession[];
  weekPlans: WeekPlan[];
  stretchFeedback: StretchFeedback[];
  checkIns: CheckIn[];
  profile: Profile;
  meta: Meta;
}

/** Live read of everything the Progress tab shows. Undefined while it first loads. */
export function useProgressData(): ProgressData | undefined {
  return useLiveQuery(async () => {
    const [lift, stretchSessions, weekPlans, stretchFeedback, checkIns, profile, meta] =
      await Promise.all([
        loadLiftData(),
        db.stretchSessions.toArray(),
        db.weekPlans.toArray(),
        db.stretchFeedback.toArray(),
        db.checkIns.toArray(),
        getProfile(),
        getMeta(),
      ]);
    return {
      lift,
      stretchSessions,
      weekPlans,
      stretchFeedback,
      checkIns,
      profile,
      meta,
    };
  }, []);
}
