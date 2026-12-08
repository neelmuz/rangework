import type { WeightUnit } from '../../config/app';
import { BODYWEIGHT } from '../../config/program';
import { convertWeight, roundToIncrement } from '../units';
import { exerciseIncrement, lightestLoad } from './increments';
import { isFailureWeek, phaseFor, restFor, setsAndReps, type Phase } from './program';
import type {
  EngineContext,
  ExerciseProgress,
  Measure,
  StrengthExerciseInfo,
} from './types';
import { warmupSets, type WarmupSet } from './warmup';

/** The extra final effort on a failure week. */
export interface FailureSet {
  mode: 'failure' | 'technical' | 'max_good_form';
  /** True for one more set after the regular sets. False when the last regular set is it. */
  extra: boolean;
}

/** What to do for one exercise in one session. */
export interface Prescription {
  exerciseId: string;
  week: number;
  phase: Phase;
  scheme: StrengthExerciseInfo['scheme'];
  /** Regular sets. An extra failure set is not counted here. */
  sets: number;
  /** Sets that must reach the target. One less when the last set is the max-reps set. */
  targetSets: number;
  /** Target reps per set. Seconds for a hold. */
  reps: number;
  measure: Measure;
  unit: WeightUnit;
  load?: number;
  bandLevel?: number;
  ladderLevel?: number;
  /** True until the user picks a starting load, band or ladder level. */
  needsStart: boolean;
  loadReason: 'start' | 'continue' | 'phase_jump';
  /** The jump between loads. Load work only. */
  increment?: number;
  failureSet: FailureSet | null;
  restSec: number;
  /** Empty from `prescribe`. `withWarmups` fills it for the first compound of a phase 3 session. */
  warmupSets: WarmupSet[];
}

export type PrescribeContext = EngineContext & { week: number };

function failureFor(
  exercise: StrengthExerciseInfo,
  week: number,
  ctx: EngineContext,
  bodyweight: boolean,
): FailureSet | null {
  if (!isFailureWeek(week, ctx.program.failureFrequency)) return null;
  if (bodyweight) return { mode: 'max_good_form', extra: false };
  return {
    mode: exercise.failureSetMode === 'true' ? 'failure' : 'technical',
    extra: true,
  };
}

/** Moves a stored load into the logging unit, on the increment grid. */
function inUnit(
  value: number,
  from: WeightUnit,
  to: WeightUnit,
  increment: number,
): number {
  return from === to
    ? value
    : roundToIncrement(convertWeight(value, from, to), increment, 'nearest');
}

/**
 * The prescription for an exercise in a program week. `progress` is what was stored after the
 * last session, or undefined the first time.
 */
export function prescribe(
  exercise: StrengthExerciseInfo,
  progress: ExerciseProgress | undefined,
  ctx: PrescribeContext,
): Prescription {
  const week = Math.max(1, ctx.week);
  const phase = phaseFor(week, ctx.program);
  const restSec = restFor(phase, exercise.kind, exercise.scheme, ctx.program);
  const base = {
    exerciseId: exercise.id,
    week,
    phase,
    scheme: exercise.scheme,
    unit: ctx.unit,
    restSec,
    warmupSets: [] as WarmupSet[],
  };

  if (exercise.scheme === 'ladder' || exercise.scheme === 'reps') {
    const levels = exercise.ladder ? ctx.ladders[exercise.ladder] : undefined;
    const level = exercise.ladder ? (progress?.ladderLevel ?? 1) : undefined;
    const measure: Measure =
      levels?.find((l) => l.level === level)?.measure === 'hold' ? 'hold' : 'reps';
    const failureSet = failureFor(exercise, week, ctx, true);
    return {
      ...base,
      sets: BODYWEIGHT.sets,
      targetSets: failureSet ? BODYWEIGHT.sets - 1 : BODYWEIGHT.sets,
      reps:
        progress?.target ??
        (measure === 'hold' ? BODYWEIGHT.startHoldSecs : BODYWEIGHT.startReps),
      measure,
      ladderLevel: level,
      needsStart: exercise.scheme === 'ladder' && progress === undefined,
      loadReason: progress === undefined ? 'start' : 'continue',
      failureSet,
    };
  }

  const { sets, reps } = setsAndReps(phase, ctx.program);
  const failureSet = failureFor(exercise, week, ctx, false);
  const common = {
    ...base,
    sets,
    targetSets: sets,
    reps,
    measure: 'reps' as const,
    failureSet,
  };

  if (exercise.scheme === 'band_level') {
    if (progress?.bandLevel === undefined) {
      return { ...common, bandLevel: 0, needsStart: true, loadReason: 'start' };
    }
    const jump = progress.phase !== undefined && progress.phase < phase;
    return {
      ...common,
      bandLevel: jump ? Math.min(3, progress.bandLevel + 1) : progress.bandLevel,
      needsStart: false,
      loadReason: jump ? 'phase_jump' : 'continue',
    };
  }

  // Load work.
  const increment = exerciseIncrement(exercise, ctx);
  if (progress?.load === undefined) {
    return { ...common, increment, needsStart: true, loadReason: 'start' };
  }
  const jump = progress.phase !== undefined && progress.phase < phase;
  if (!jump) {
    return {
      ...common,
      load: inUnit(progress.load, progress.unit, ctx.unit, increment),
      increment,
      needsStart: false,
      loadReason: 'continue',
    };
  }
  // First prescription of a later phase: the last load actually lifted times the factor,
  // rounded up. A phase that was skipped is covered by applying the factor once.
  const from = progress.lastWorkingLoad ?? progress.load;
  const factor =
    phase === 2 ? ctx.program.phaseJump.toPhase2 : ctx.program.phaseJump.toPhase3;
  const lastLifted = inUnit(from, progress.unit, ctx.unit, increment);
  return {
    ...common,
    load: roundToIncrement(lastLifted * factor, increment, 'up'),
    increment,
    needsStart: false,
    loadReason: 'phase_jump',
  };
}

/**
 * Adds warm-up sets to a session's prescriptions (TRAINING_RULES 4.5). In phase 3 the first
 * compound exercise of the session gets a ramp up to its working load, if it is load work and
 * has a load. If the first compound cannot take one (bodyweight, bands, no load yet), no other
 * exercise gets it. Everything else is returned as it was. The order is kept and the input
 * is not changed.
 */
export function withWarmups(
  items: ReadonlyArray<{ exercise: StrengthExerciseInfo; prescription: Prescription }>,
  ctx: EngineContext,
): Prescription[] {
  const first = items.findIndex((i) => i.exercise.kind === 'compound');
  return items.map((item, index) => {
    const { exercise, prescription } = item;
    if (
      index !== first ||
      prescription.phase !== 3 ||
      prescription.scheme !== 'load' ||
      prescription.load === undefined
    ) {
      return prescription;
    }
    const sets = warmupSets(
      prescription.load,
      lightestLoad(exercise, ctx),
      exerciseIncrement(exercise, ctx),
    );
    return { ...prescription, warmupSets: sets };
  });
}
