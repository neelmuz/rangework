import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db';
import { allStrengthExercises } from '../../data/seed';
import { todayISO } from '../../domain/dates';
import { groupOfMuscle } from '../../domain/strength/muscles';
import { getMeta, getProfile, getSettings } from '../../data/repos';
import type { StretchContext } from './plan';

/** Live read of everything the stretch screens need. Undefined while it first loads. */
export function useStretchContext(): StretchContext | undefined {
  return useLiveQuery(async () => {
    const [settings, profile, meta, feedback, checkIns, routines, sessions, custom, lifts, catalog] =
      await Promise.all([
        getSettings(),
        getProfile(),
        getMeta(),
        db.stretchFeedback.toArray(),
        db.checkIns.toArray(),
        db.stretchRoutines.toArray(),
        db.stretchSessions.toArray(),
        db.stretchExercises.toArray(),
        db.liftSessions.where('date').equals(todayISO()).toArray(),
        allStrengthExercises(),
      ]);
    // The muscle groups of today's lift, from every exercise in today's sessions.
    const byId = new Map(catalog.map((e) => [e.id, e]));
    const liftGroups = [
      ...new Set(
        lifts
          .flatMap((s) => s.exercises.map((x) => byId.get(x.exerciseId)?.primaryMuscles[0]))
          .map(groupOfMuscle)
          .filter((g): g is NonNullable<typeof g> => g !== undefined),
      ),
    ];
    return { settings, profile, meta, feedback, checkIns, routines, sessions, custom, liftGroups };
  }, []);
}
