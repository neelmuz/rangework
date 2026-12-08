import type { WeightUnit } from '../config/app';

// Weight helpers. Stored loads keep the unit the user logged plus a canonical kg value.

export const KG_PER_LB = 0.45359237;
export const LB_PER_KG = 1 / KG_PER_LB;

export const INCREMENT_CLASSES = [
  'lower_compound',
  'upper_compound',
  'isolation',
] as const;
export type IncrementClass = (typeof INCREMENT_CLASSES)[number];
export type Increments = Record<WeightUnit, Record<IncrementClass, number>>;

/** TRAINING_RULES 2. Kept per unit, so changing units never converts a jump into an odd number. */
export const DEFAULT_INCREMENTS: Increments = {
  kg: { lower_compound: 5, upper_compound: 2.5, isolation: 2.5 },
  lb: { lower_compound: 10, upper_compound: 5, isolation: 5 },
};

function assertFinite(value: number, name: string): void {
  if (!Number.isFinite(value)) throw new RangeError(`${name} must be a finite number`);
}

/** Trims float noise such as 0.30000000000000004. */
function clean(x: number): number {
  return Number(x.toFixed(6));
}

export function toKg(load: number, unit: WeightUnit): number {
  assertFinite(load, 'load');
  return unit === 'kg' ? load : load * KG_PER_LB;
}

export function fromKg(kg: number, unit: WeightUnit): number {
  assertFinite(kg, 'kg');
  return unit === 'kg' ? kg : kg * LB_PER_KG;
}

export function convertWeight(value: number, from: WeightUnit, to: WeightUnit): number {
  return from === to ? value : fromKg(toKg(value, from), to);
}

/** The value stored in `loadKg`: kg rounded to 2 decimals. */
export function canonicalKg(load: number, unit: WeightUnit): number {
  return Math.round(toKg(load, unit) * 100) / 100;
}

export type RoundMode = 'nearest' | 'up' | 'down';

/**
 * Rounds a load to a multiple of the increment. Ties go up in `nearest`.
 * A small tolerance keeps results such as 22.5 at 2.5 or 0.3 at 0.1 from missing by one step.
 */
export function roundToIncrement(
  value: number,
  increment: number,
  mode: RoundMode = 'nearest',
): number {
  assertFinite(value, 'value');
  if (value < 0) throw new RangeError('value must not be negative');
  if (!(increment > 0) || !Number.isFinite(increment)) {
    throw new RangeError('increment must be greater than 0');
  }
  const eps = 1e-9;
  const q = value / increment;
  const steps =
    mode === 'up'
      ? Math.ceil(q - eps)
      : mode === 'down'
        ? Math.floor(q + eps)
        : Math.floor(q + 0.5 + eps);
  return clean(steps * increment);
}

/** Display text such as "135 lb" or "62.5 kg". */
export function formatWeight(value: number, unit: WeightUnit): string {
  assertFinite(value, 'value');
  return `${Number(value.toFixed(2))} ${unit}`;
}

export function incrementFor(
  cls: IncrementClass,
  increments: Increments,
  unit: WeightUnit,
): number {
  return increments[unit][cls];
}

/** Choices offered for an increment, per unit. A saved custom value is added by the screen. */
export const INCREMENT_CHOICES: Record<WeightUnit, number[]> = {
  kg: [1.25, 2, 2.5, 5, 7.5, 10],
  lb: [2.5, 5, 10, 15, 20, 25],
};

/** Choices for the smallest dumbbell jump, per unit. */
export const DUMBBELL_STEP_CHOICES: Record<WeightUnit, number[]> = {
  kg: [1, 1.25, 2, 2.5, 5],
  lb: [2.5, 5, 10],
};
