// Routine generation, ported from legacy/adaptive.js (POOLS, generateDay) and scaled by
// session length (SPEC 6).

export interface ExerciseInfo {
  name: string;
  kind: 'Hold' | 'Dynamic';
  /** Default seconds. Dynamic stretches keep it. */
  secs: number;
  sides: string[];
}

export type ExerciseLookup = Record<string, ExerciseInfo>;

export interface RoutineRow {
  id: string;
  secs: number;
  rest: number;
  rounds: number;
  sides: string[];
}

export type SessionMinutes = 10 | 15 | 20;

/** Hold seconds by band (legacy). */
export const HOLD_SECS = [30, 30, 40, 45] as const;
export const MIN_HOLD_SECS = 30;
export const ROUNDS = 2;
/** Legacy warns when the timed total passes this many seconds. */
export const LONG_SESSION_SECS = 1200;
/** The longest warm-up. One 60 s step per minute, up to 5. */
export const MAX_WARMUP_SECS = 300;

/** Quick full body uses one stretch from each of these regions. */
export const QUICK_REGIONS = [0, 1, 2, 4, 5] as const;
export const QUICK_HOLD_SECS = 20;

/** SPEC 6: 10 minutes gives 3 stretches, 15 gives 4, 20 gives 5. */
export function stretchCountFor(minutes: SessionMinutes): number {
  return minutes === 10 ? 3 : minutes === 15 ? 4 : 5;
}

/** Warm-up seconds that will really run: whole minutes, none above 5. */
export function effectiveWarmupSecs(warmupSec: number): number {
  return Math.min(MAX_WARMUP_SECS, Math.max(0, Math.floor(warmupSec / 60)) * 60);
}

/** Warm-up plus every hold, round and side. */
export function totalSeconds(rows: ReadonlyArray<RoutineRow>, warmupSec: number): number {
  const stretch = rows.reduce((n, r) => n + r.secs * r.rounds * r.sides.length, 0);
  return effectiveWarmupSecs(warmupSec) + stretch;
}

export function isLongSession(totalSec: number): boolean {
  return totalSec > LONG_SESSION_SECS;
}

export interface GenerateInput {
  /** Band 0 to 3 for this region. */
  band: number;
  minutes: SessionMinutes;
  warmupSec: number;
  /** The region's four pools, one per band. Each lists stretch ids. */
  pools: ReadonlyArray<ReadonlyArray<string>>;
  exercises: ExerciseLookup;
}

function rowFor(
  id: string,
  secs: number,
  rounds: number,
  exercises: ExerciseLookup,
): RoutineRow {
  const ex = exercises[id];
  if (!ex) throw new Error(`Unknown stretch: ${id}`);
  return { id, secs, rest: 0, rounds, sides: [...ex.sides] };
}

/**
 * The stretch ids for a band. Starts with the band's own pool. Pools hold 4 or 5 stretches,
 * so a longer session fills the gap from easier bands first, then harder ones, skipping any
 * stretch already chosen.
 */
export function pickIds(
  pools: ReadonlyArray<ReadonlyArray<string>>,
  band: number,
  count: number,
): string[] {
  const ids: string[] = [];
  const order = [band, ...[band - 1, band - 2, band - 3].filter((b) => b >= 0)];
  for (let b = band + 1; b <= 3; b++) order.push(b);
  for (const b of order) {
    for (const id of pools[b] ?? []) {
      if (ids.length >= count) return ids;
      if (!ids.includes(id)) ids.push(id);
    }
  }
  return ids;
}

/**
 * The suggested routine for one region. Takes the first stretches of the band's pool, sets
 * hold seconds from the band, then trims holds so warm-up plus stretches fit the session
 * length. Trimming removes 5 s at a time from the first row above 30 s (legacy rule).
 */
export function generateRoutine(input: GenerateInput): RoutineRow[] {
  const band = Math.max(0, Math.min(3, input.band));
  const ids = pickIds(input.pools, band, stretchCountFor(input.minutes));
  const rows = ids.map((id) => {
    const ex = input.exercises[id];
    const secs =
      ex?.kind === 'Dynamic' ? ex.secs : id === 'neck' ? MIN_HOLD_SECS : HOLD_SECS[band];
    return rowFor(id, secs, ROUNDS, input.exercises);
  });

  const cap = input.minutes * 60;
  while (totalSeconds(rows, input.warmupSec) > cap) {
    const row = rows.find((r) => r.secs > MIN_HOLD_SECS);
    if (!row) break;
    row.secs -= 5;
  }
  return rows;
}

export interface QuickInput {
  /** Pools for all 7 regions: region, then band, then ids. */
  pools: ReadonlyArray<ReadonlyArray<ReadonlyArray<string>>>;
  /** Band 0 to 3 for a region. */
  bandOf: (region: number) => number;
  exercises: ExerciseLookup;
}

/** One stretch from each of 5 regions, short holds, one round. */
export function generateQuickFullBody(input: QuickInput): RoutineRow[] {
  return QUICK_REGIONS.map((region) => {
    const band = Math.max(0, Math.min(3, input.bandOf(region)));
    const id = input.pools[region]?.[band]?.[0];
    if (!id) throw new Error(`No stretch for region ${region}`);
    const ex = input.exercises[id];
    const secs = ex?.kind === 'Dynamic' ? ex.secs : QUICK_HOLD_SECS;
    return rowFor(id, secs, 1, input.exercises);
  });
}
