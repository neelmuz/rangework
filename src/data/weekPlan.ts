import { db } from './db';
import { getProfile, getSettings } from './repos';
import { weekPlanSchema, type WeekPlan } from './schemas';
import { weekStartOf } from '../domain/dates';
import { buildWeekRow, effectiveTarget } from '../domain/schedule/today';
import type { Track } from '../domain/schedule/week';

/** Dates of finished lift sessions and completed stretch sessions (quick ones count). */
export async function doneDatesByTrack(): Promise<{ lift: string[]; stretch: string[] }> {
  const [lift, stretch] = await Promise.all([
    db.liftSessions.where('status').equals('done').toArray(),
    db.stretchSessions.toArray(),
  ]);
  return {
    lift: lift.map((s) => s.date),
    stretch: stretch.filter((s) => s.completed).map((s) => s.date),
  };
}

/**
 * Plans the rest of the week that holds `today` and stores it. Safe to run any number of
 * times: the same inputs give the same row. Only future days move. Past history is untouched.
 */
export async function replanWeek(
  today: string,
  override?: Partial<{ lift: number | null; stretch: number | null }>,
): Promise<WeekPlan> {
  return db.transaction(
    'rw',
    [db.weekPlans, db.profile, db.settings, db.liftSessions, db.stretchSessions],
    async () => {
      const [profile, settings, done] = await Promise.all([
        getProfile(),
        getSettings(),
        doneDatesByTrack(),
      ]);
      const key = weekStartOf(today, settings.weekStart);
      const stored = await db.weekPlans.get(key);
      const pick = (track: Track, current: number | undefined) => {
        const o = override?.[track];
        return o === undefined ? current : o === null ? undefined : o;
      };
      const liftOverride = pick('lift', stored?.liftTarget);
      const stretchOverride = pick('stretch', stored?.stretchTarget);

      const row = buildWeekRow({
        weekStart: settings.weekStart,
        today,
        lift: {
          target: profile.tracks.lift
            ? effectiveTarget(liftOverride, profile.liftTarget)
            : 0,
          preferredDays: profile.preferredLiftDays,
          doneDates: done.lift,
        },
        // No preferred stretch days exist yet, so stretch days are spread.
        stretch: {
          target: profile.tracks.stretch
            ? effectiveTarget(stretchOverride, profile.stretchTarget)
            : 0,
          preferredDays: [],
          doneDates: done.stretch,
        },
        previous: stored?.days ?? [],
        liftOverride,
        stretchOverride,
      });
      const parsed = weekPlanSchema.parse(row);
      if (JSON.stringify(parsed) !== JSON.stringify(stored))
        await db.weekPlans.put(parsed);
      return parsed;
    },
  );
}

/** Sets this week's target for one track and replans the rest of the week. */
export const setWeekTarget = (track: Track, value: number, today: string) =>
  replanWeek(today, { [track]: value });

/** Goes back to the default target for one track. */
export const clearWeekTarget = (track: Track, today: string) =>
  replanWeek(today, { [track]: null });
