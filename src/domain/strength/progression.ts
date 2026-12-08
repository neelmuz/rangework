import { BODYWEIGHT } from '../../config/program';
import { sameCalendarWeek } from '../dates';
import { roundToIncrement } from '../units';
import type { SetKind } from './e1rm';
import { exerciseIncrement } from './increments';
import { phaseFor } from './program';
import type {
  Effort,
  EngineContext,
  ExerciseProgress,
  Measure,
  StrengthExerciseInfo,
} from './types';

/** What happened in one session for one exercise. */
export interface SessionResult {
  date: string;
  /** The load lifted, in the logging unit (load work). */
  load?: number;
  bandLevel?: number;
  ladderLevel?: number;
  /** The prescribed reps per set, or seconds for a hold. */
  targetReps: number;
  /** How many sets had to reach the target. */
  targetSets: number;
  sets: ReadonlyArray<{ reps: number; kind: SetKind; done: boolean }>;
  effort: Effort;
}

export type ProgressContext = EngineContext & { week: number };

/** The share of load removed after two missed sessions in a row. */
export const DELOAD_FRACTION = 0.1;

/**
 * Every required set was done and reached the target, and the user did not rate the session
 * "missed". Warm-up sets and the extra failure set do not count either way.
 *
 * Only the first `targetSets` working sets are checked. On a bodyweight failure week the last
 * set is the max-reps set and is not required to reach the target, so it must not be held
 * against the user even if it was logged as a plain working set. (Logging it as kind
 * "failure" is still better, so volume and records see it for what it is.)
 */
export function hitTargets(result: SessionResult): boolean {
  if (result.effort === 'missed') return false;
  const working = result.sets.filter((s) => s.kind === 'working' && s.done);
  const required = working.slice(0, result.targetSets);
  return (
    required.length >= result.targetSets &&
    required.every((s) => s.reps >= result.targetReps)
  );
}

const money = (n: number) => Number(n.toFixed(4));

function loadProgress(
  exercise: StrengthExerciseInfo,
  progress: ExerciseProgress | undefined,
  result: SessionResult,
  ctx: ProgressContext,
): ExerciseProgress {
  const phase = phaseFor(ctx.week, ctx.program);
  const used = result.load;
  if (used === undefined || !(used > 0))
    return progress ?? { unit: ctx.unit, stallCount: 0 };

  const inc = exerciseIncrement(exercise, ctx);
  const hit = hitTargets(result);
  // Misses count only on the same load, in the same phase. A new load (a phase jump, a deload,
  // or a load the user chose) starts the count again.
  const continues =
    (progress?.lastWorkingLoad === undefined || progress.lastWorkingLoad === used) &&
    (progress?.phase === undefined || progress.phase === phase);
  let stall = continues ? (progress?.stallCount ?? 0) : 0;
  let next = used;
  let lastIncreaseDate = progress?.lastIncreaseDate;

  if (hit) {
    stall = 0;
    if (phase < 3) {
      // Double progression: Easy +2 increments, Solid +1, Hard holds.
      const steps = result.effort === 'easy' ? 2 : result.effort === 'solid' ? 1 : 0;
      if (steps > 0) {
        next = money(used + steps * inc);
        lastIncreaseDate = result.date;
      }
    } else {
      // Phase 3: one increase per calendar week, and not after a Hard session.
      const already =
        lastIncreaseDate !== undefined &&
        sameCalendarWeek(lastIncreaseDate, result.date, ctx.weekStart);
      if (result.effort !== 'hard' && !already) {
        next = money(used + inc);
        lastIncreaseDate = result.date;
      }
    }
  } else {
    stall += 1;
    if (stall >= 2) {
      // Two sessions with missed reps in a row: drop 10 percent, round, continue.
      let dropped = roundToIncrement(used * (1 - DELOAD_FRACTION), inc, 'nearest');
      // On a small load, 10 percent is under half an increment and rounds back to the same
      // load. A deload must take something off, so it drops one increment then.
      if (dropped >= used) dropped = used - inc;
      next = money(Math.max(inc, dropped));
      stall = 0;
    }
  }

  return {
    ...progress,
    unit: ctx.unit,
    load: next,
    lastWorkingLoad: used,
    phase,
    stallCount: stall,
    lastIncreaseDate,
  };
}

function bandProgress(
  progress: ExerciseProgress | undefined,
  result: SessionResult,
  ctx: ProgressContext,
): ExerciseProgress {
  const phase = phaseFor(ctx.week, ctx.program);
  const used = result.bandLevel ?? progress?.bandLevel;
  if (used === undefined) return progress ?? { unit: ctx.unit, stallCount: 0 };

  const hit = hitTargets(result);
  let level = used;
  const continues =
    (progress?.bandLevel === undefined || progress.bandLevel === used) &&
    (progress?.phase === undefined || progress.phase === phase);
  let stall = continues ? (progress?.stallCount ?? 0) : 0;
  let lastIncrease = progress?.lastIncreaseDate;
  if (hit) {
    stall = 0;
    if (result.effort === 'easy' || result.effort === 'solid') {
      // Same rule as loads: every session in phases 1 and 2, once a calendar week in phase 3.
      const already =
        phase >= 3 &&
        lastIncrease !== undefined &&
        sameCalendarWeek(lastIncrease, result.date, ctx.weekStart);
      if (!already) {
        level = Math.min(3, used + 1);
        if (level > used) lastIncrease = result.date;
      }
    }
  } else {
    stall += 1;
    if (stall >= 2) {
      level = Math.max(0, used - 1);
      stall = 0;
    }
  }
  return {
    ...progress,
    unit: ctx.unit,
    bandLevel: level,
    phase,
    stallCount: stall,
    lastIncreaseDate: lastIncrease,
  };
}

function startFor(measure: Measure): number {
  return measure === 'hold' ? BODYWEIGHT.startHoldSecs : BODYWEIGHT.startReps;
}

/**
 * Bodyweight work (TRAINING_RULES 6.2). Reps: add 1 per set each session until 3 x 8, then
 * move up a ladder level and restart at 5. Holds: add 5 s each session until 30 s, then move
 * up. Two misses in a row: back to the start target, or down a level if already there.
 */
function bodyweightProgress(
  exercise: StrengthExerciseInfo,
  progress: ExerciseProgress | undefined,
  result: SessionResult,
  ctx: ProgressContext,
): ExerciseProgress {
  const phase = phaseFor(ctx.week, ctx.program);
  const levels = exercise.ladder ? ctx.ladders[exercise.ladder] : undefined;
  const maxLevel = levels ? Math.max(...levels.map((l) => l.level)) : 1;
  const measureOf = (level: number): Measure =>
    levels?.find((l) => l.level === level)?.measure === 'hold' ? 'hold' : 'reps';

  let level = exercise.ladder ? (result.ladderLevel ?? progress?.ladderLevel ?? 1) : 1;
  const measure = measureOf(level);
  let target = result.targetReps;
  // Misses count only at the same ladder level and target.
  const continues =
    (progress?.target === undefined || progress.target === target) &&
    (!exercise.ladder ||
      progress?.ladderLevel === undefined ||
      progress.ladderLevel === level);
  let stall = continues ? (progress?.stallCount ?? 0) : 0;

  if (hitTargets(result)) {
    stall = 0;
    if (measure === 'reps') {
      if (!exercise.ladder) {
        target = Math.min(BODYWEIGHT.noLadderCeiling, target + 1);
      } else if (target < BODYWEIGHT.levelUpReps) {
        target += 1;
      } else if (level < maxLevel) {
        level += 1;
        target = startFor(measureOf(level));
      }
    } else if (target < BODYWEIGHT.levelUpHoldSecs) {
      target = Math.min(BODYWEIGHT.levelUpHoldSecs, target + BODYWEIGHT.holdStepSecs);
    } else if (level < maxLevel) {
      level += 1;
      target = startFor(measureOf(level));
    }
  } else {
    stall += 1;
    if (stall >= 2) {
      stall = 0;
      if (target > startFor(measure)) {
        target = startFor(measure);
      } else if (level > 1) {
        level -= 1;
        target = startFor(measureOf(level));
      }
    }
  }

  return {
    ...progress,
    unit: ctx.unit,
    phase,
    stallCount: stall,
    target,
    ...(exercise.ladder ? { ladderLevel: level } : {}),
  };
}

/**
 * The progress to store after a session. It is a pure function: the same inputs give the same
 * result, and nothing is written. The caller saves the returned value.
 */
export function progressExercise(
  exercise: StrengthExerciseInfo,
  progress: ExerciseProgress | undefined,
  result: SessionResult,
  ctx: ProgressContext,
): ExerciseProgress {
  if (exercise.scheme === 'ladder' || exercise.scheme === 'reps') {
    return bodyweightProgress(exercise, progress, result, ctx);
  }
  if (exercise.scheme === 'band_level') return bandProgress(progress, result, ctx);
  return loadProgress(exercise, progress, result, ctx);
}
