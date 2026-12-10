import type { WeekStart } from '../../config/app';
import { addDays, weekStartOf } from '../dates';
import { countsAsWork, detectPRs, e1rm, type PR, type SetLog } from '../strength/e1rm';
import { weeklySetsPerMuscle } from '../strength/volume';

export interface SessionPoint {
  date: string;
  /** Best estimated 1RM that day, in kg. Missing when no set had 1 to 10 reps and a load. */
  e1rm?: number;
  /** Heaviest working or failure set, in kg. */
  bestLoad?: number;
  /** Sum of load x reps over working and failure sets, in kg. */
  volume?: number;
}

/** Exercises that have at least one counted set, so the picker only lists what has data. */
export function exercisesWithHistory(history: readonly SetLog[]): string[] {
  return [...new Set(history.filter(countsAsWork).map((s) => s.exerciseId))];
}

/** One point per day this exercise was done. Sets from two sessions on one day are merged. */
export function sessionSeries(
  history: readonly SetLog[],
  exerciseId: string,
): SessionPoint[] {
  const byDate = new Map<string, SetLog[]>();
  for (const s of history) {
    if (s.exerciseId !== exerciseId || !countsAsWork(s)) continue;
    byDate.set(s.date, [...(byDate.get(s.date) ?? []), s]);
  }
  return [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, sets]) => {
      const estimates = sets
        .map((s) => e1rm(s.loadKg, s.reps))
        .filter((v): v is number => v !== null);
      const loads = sets.map((s) => s.loadKg).filter((v) => v > 0);
      const volume = sets.reduce((sum, s) => sum + s.loadKg * s.reps, 0);
      return {
        date,
        e1rm: estimates.length ? Math.max(...estimates) : undefined,
        bestLoad: loads.length ? Math.max(...loads) : undefined,
        volume: volume > 0 ? volume : undefined,
      };
    });
}

/** Every record set for an exercise, in date order, found by replaying one day at a time. */
export function prTimeline(history: readonly SetLog[], exerciseId: string): PR[] {
  // Group by day once, then replay the days in order. Each day is compared with the sets
  // before it, which grow as the replay goes. No day re-reads the whole history.
  const byDate = new Map<string, SetLog[]>();
  for (const s of history) {
    if (s.exerciseId !== exerciseId) continue;
    const day = byDate.get(s.date);
    if (day) day.push(s);
    else byDate.set(s.date, [s]);
  }
  const out: PR[] = [];
  const before: SetLog[] = [];
  for (const date of [...byDate.keys()].sort()) {
    const day = byDate.get(date)!;
    out.push(...detectPRs(before, day));
    before.push(...day);
  }
  return out;
}

/** Hard sets per muscle for the calendar week that holds `anchor`. */
export function muscleWeek(
  history: readonly SetLog[],
  exercises: Readonly<Record<string, { primaryMuscles: readonly string[] }>>,
  weekStart: WeekStart,
  anchor: string,
): Record<string, number> {
  const start = weekStartOf(anchor, weekStart);
  const end = addDays(start, 6);
  return weeklySetsPerMuscle(
    history.filter((s) => s.date >= start && s.date <= end),
    exercises,
  );
}
