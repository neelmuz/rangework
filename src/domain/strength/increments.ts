import type { WeightUnit } from '../../config/app';
import { BAR_LOADS, type BarKind } from '../../config/program';
import { convertWeight, incrementFor, type Increments } from '../units';

/** The parts of an exercise that decide its load jump. */
export interface IncrementExercise {
  incrementClass: string;
  equipment: readonly string[];
}

/** What the user set in Settings and in the home equipment profile. */
export interface IncrementContext {
  increments: Increments;
  /** The unit loads are logged in. */
  unit: WeightUnit;
  equipment?: { unit?: WeightUnit; dumbbellStep?: number };
  /** The bar the user trains with. Missing means a standard bar. */
  bar?: BarKind;
}

const CLASSES = ['lower_compound', 'upper_compound', 'isolation'] as const;
type Class = (typeof CLASSES)[number];

/** A dumbbell exercise, with or without a bench. A cable or barbell option rules it out. */
const usesOnlyDumbbells = (e: IncrementExercise) =>
  e.equipment.includes('dumbbell') &&
  e.equipment.every((x) => x === 'dumbbell' || x === 'bench');

const asClass = (c: string): Class =>
  CLASSES.includes(c as Class) ? (c as Class) : 'isolation';

/**
 * The jump between two loads for an exercise. Exercises done only with dumbbells use the
 * smallest dumbbell jump from the home equipment profile (TRAINING_RULES 6.1), converted to the logging unit
 * and rounded to 0.5. Everything else uses its increment class from Settings.
 */
export function exerciseIncrement(
  exercise: IncrementExercise,
  ctx: IncrementContext,
): number {
  const step = ctx.equipment?.dumbbellStep;
  if (step && step > 0 && usesOnlyDumbbells(exercise)) {
    const from = ctx.equipment?.unit ?? ctx.unit;
    if (from === ctx.unit) return step;
    return Math.max(0.5, Math.round(convertWeight(step, from, ctx.unit) * 2) / 2);
  }
  return incrementFor(asClass(exercise.incrementClass), ctx.increments, ctx.unit);
}

/** The weight of the user's bar in the logging unit. 0 when they set no bar. */
export const barWeight = (ctx: Pick<IncrementContext, 'bar' | 'unit'>): number =>
  BAR_LOADS[ctx.bar ?? 'standard'][ctx.unit];

/**
 * The lightest load for an exercise. A barbell exercise starts at the empty bar. Anything
 * else, or a barbell with no bar set, starts at one increment.
 */
export function lightestLoad(exercise: IncrementExercise, ctx: IncrementContext): number {
  const bar = barWeight(ctx);
  if (exercise.equipment.includes('barbell') && bar > 0) return bar;
  return exerciseIncrement(exercise, ctx);
}
