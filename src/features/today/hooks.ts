import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db';
import { loadLiftData } from '../../data/lift';
import type { LiftData } from '../../data/liftContext';
import type { WeekPlan } from '../../data/schemas';
import { weekStartOf } from '../../domain/dates';
import { getSettings } from '../../data/repos';
import type { StretchContext } from '../stretch/plan';

export interface TodayData {
  lift: LiftData;
  stretch: StretchContext;
  checkInDates: string[];
  /** This week's stored plan, if one has been made yet. */
  week: WeekPlan | undefined;
}

/** Live read of everything the Today tab needs. Undefined while it first loads. */
export function useTodayData(today: string): TodayData | undefined {
  return useLiveQuery(async () => {
    const [lift, settings, feedback, routines, sessions, custom, checkIns, hurt] =
      await Promise.all([
        loadLiftData(),
        getSettings(),
        db.stretchFeedback.toArray(),
        db.stretchRoutines.toArray(),
        db.stretchSessions.toArray(),
        db.stretchExercises.toArray(),
        db.checkIns.toArray(),
        db.injuries.where('kind').equals('stretch').toArray(),
      ]);
    const week = await db.weekPlans.get(weekStartOf(today, settings.weekStart));
    const stretch: StretchContext = {
      settings: lift.settings,
      profile: lift.profile,
      meta: lift.meta,
      feedback,
      checkIns,
      routines,
      sessions,
      custom,
      injured: new Set(hurt.map((i) => i.itemId)),
    };
    return { lift, stretch, checkInDates: checkIns.map((c) => c.date), week };
  }, [today]);
}
