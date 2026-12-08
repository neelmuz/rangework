import { countsAsWork, type SetKind } from './e1rm';

interface SummarySet {
  kind: SetKind;
  done: boolean;
  reps: number;
  loadKg: number;
}

/** Sets that were done and are not warm-ups. These are the sets that count. */
export function countWorkSets(
  sets: ReadonlyArray<Pick<SummarySet, 'kind' | 'done'>>,
): number {
  return sets.filter(countsAsWork).length;
}

/** Total load moved in kg: load times reps over the sets that count. Bodyweight sets add nothing. */
export function volumeKg(sets: ReadonlyArray<SummarySet>): number {
  return sets
    .filter(countsAsWork)
    .reduce((sum, s) => sum + (s.loadKg > 0 ? s.loadKg * s.reps : 0), 0);
}

/** Whole seconds between two ISO date-times, never negative. */
export function secondsBetween(startIso: string, endIso: string): number {
  const ms = Date.parse(endIso) - Date.parse(startIso);
  return Number.isFinite(ms) ? Math.max(0, Math.round(ms / 1000)) : 0;
}
