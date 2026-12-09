import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db';
import { getMeta, getProfile, getSettings } from '../../data/repos';
import type { StretchContext } from './plan';

/** Live read of everything the stretch screens need. Undefined while it first loads. */
export function useStretchContext(): StretchContext | undefined {
  return useLiveQuery(async () => {
    const [settings, profile, meta, feedback, checkIns, routines, sessions, custom] =
      await Promise.all([
        getSettings(),
        getProfile(),
        getMeta(),
        db.stretchFeedback.toArray(),
        db.checkIns.toArray(),
        db.stretchRoutines.toArray(),
        db.stretchSessions.toArray(),
        db.stretchExercises.toArray(),
      ]);
    return { settings, profile, meta, feedback, checkIns, routines, sessions, custom };
  }, []);
}
