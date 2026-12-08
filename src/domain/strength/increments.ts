import type { WeightUnit } from '../../config/app';
import { BAR_WEIGHT } from '../../config/program';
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

/**
 * The lightest load for an exercise. A barbell exercise starts at the empty bar. Anything
 * else starts at one increment.
 */
export function lightestLoad(exercise: IncrementExercise, ctx: IncrementContext): number {
  if (exercise.equipment.includes('barbell')) return BAR_WEIGHT[ctx.unit];
  return exerciseIncrement(exercise, ctx);
}
