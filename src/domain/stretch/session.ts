import { effectiveWarmupSecs, type ExerciseLookup, type RoutineRow } from './routine';

/** One timed step of a session: a warm-up movement, or one side of one round of a stretch. */
export interface Step {
  kind: 'warmup' | 'hold';
  exerciseId: string;
  name: string;
  secs: number;
  /** Side label such as "Left", "Right", "Both" or "Alternate". */
  side: string;
  round: number;
  rounds: number;
  /** Zero-based position and the number of steps. */
  index: number;
  total: number;
}

/** A region 0 to 6, a quick full body, or a cool-down matched to the day's lift. */
export type SessionRegion = number | 'quick' | 'paired';

export const WARMUP_STEP_SECS = 60;

const WARMUP_DEFAULT = ['march', 'step', 'hinge', 'swing', 'open'];
const WARMUP_UPPER = ['march', 'step', 'arms', 'hinge', 'open'];
const WARMUP_ANKLES = ['march', 'step', 'hinge', 'open', 'ankle'];

/** Warm-up movements by region (legacy). Regions 2 and 4 use arms, region 6 uses ankles. */
export function warmupIdsFor(region: SessionRegion): string[] {
  if (region === 2 || region === 4) return [...WARMUP_UPPER];
  if (region === 6) return [...WARMUP_ANKLES];
  return [...WARMUP_DEFAULT];
}

export interface BuildInput {
  rows: ReadonlyArray<RoutineRow>;
  warmupSec: number;
  region: SessionRegion;
  exercises: ExerciseLookup;
}

/**
 * The ordered steps of a session. Warm-up first, one 60 s step per minute. Then each row,
 * each round, each side. There are no rest steps.
 */
export function buildSteps(input: BuildInput): Step[] {
  const draft: Omit<Step, 'index' | 'total'>[] = [];

  const warmupCount = effectiveWarmupSecs(input.warmupSec) / WARMUP_STEP_SECS;
  for (const id of warmupIdsFor(input.region).slice(0, warmupCount)) {
    const ex = input.exercises[id];
    if (!ex) continue;
    draft.push({
      kind: 'warmup',
      exerciseId: id,
      name: ex.name,
      secs: WARMUP_STEP_SECS,
      side: ex.sides[0] ?? 'Both',
      round: 1,
      rounds: 1,
    });
  }

  for (const row of input.rows) {
    const ex = input.exercises[row.id];
    if (!ex) continue;
    for (let round = 1; round <= row.rounds; round++) {
      for (const side of row.sides) {
        draft.push({
          kind: 'hold',
          exerciseId: row.id,
          name: ex.name,
          secs: row.secs,
          side,
          round,
          rounds: row.rounds,
        });
      }
    }
  }

  return draft.map((s, index) => ({ ...s, index, total: draft.length }));
}
