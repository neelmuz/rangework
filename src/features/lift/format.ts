import { formatWeight } from '../../domain/units';
import type { SessionPlan } from '../../data/schemas';
import type { FailureSet, Prescription } from '../../domain/strength/prescription';

export const BAND_NAMES = ['Light', 'Medium', 'Heavy', 'Extra heavy'] as const;

export const FOCUS_LABELS = { push: 'Push', legs: 'Legs', pull: 'Pull', core: 'Core' } as const;

/** Plain words for the extra effort on a failure week. */
export function failureText(failure: FailureSet | null): string | null {
  if (!failure) return null;
  if (failure.mode === 'failure') return 'Last set to failure';
  if (failure.mode === 'technical') {
    return 'Last set: max reps with good form, stop with 1 rep left';
  }
  return 'Last set: max reps with good form';
}

export interface PrescriptionText {
  /** The main line, such as "5 x 10 at 100 lb". */
  line: string;
  /** Smaller lines: the failure set, warm-ups, rest. */
  notes: string[];
}

/** What a prescription says, for the start screen and the logging cards. */
export function describePrescription(
  p: Prescription,
  ladderName?: string,
): PrescriptionText {
  const notes: string[] = [];
  let line: string;

  if (p.scheme === 'load') {
    line = p.needsStart
      ? `${p.sets} x ${p.reps}. Pick a starting load.`
      : `${p.sets} x ${p.reps} at ${formatWeight(p.load ?? 0, p.unit)}`;
  } else if (p.scheme === 'band_level') {
    line = p.needsStart
      ? `${p.sets} x ${p.reps}. Pick a band.`
      : `${p.sets} x ${p.reps} with the ${BAND_NAMES[p.bandLevel ?? 0].toLowerCase()} band`;
  } else if (p.scheme === 'ladder') {
    const unit = p.measure === 'hold' ? ' s hold' : '';
    line = `${p.sets} x ${p.reps}${unit}${ladderName ? `: ${ladderName}` : ''}`;
    if (p.needsStart) line += '. Pick your level.';
  } else {
    line = `${p.sets} x ${p.reps}`;
  }

  const failure = failureText(p.failureSet);
  if (failure) notes.push(failure);
  if (p.warmupSets.length > 0) notes.push(`${p.warmupSets.length} warm-up sets first`);
  notes.push(`Rest ${p.restSec} s`);
  return { line, notes };
}

/** A stored session plan as a prescription, so one function words both. */
export function planToPrescription(
  plan: SessionPlan,
  exerciseId: string,
  warmupCount = 0,
): Prescription {
  return {
    exerciseId,
    week: plan.week,
    phase: plan.phase as 1 | 2 | 3,
    scheme: plan.scheme,
    sets: plan.sets,
    targetSets: plan.targetSets,
    reps: plan.reps,
    measure: plan.measure,
    unit: plan.unit,
    load: plan.load,
    bandLevel: plan.bandLevel,
    ladderLevel: plan.ladderLevel,
    needsStart: plan.needsStart,
    loadReason: plan.needsStart ? 'start' : 'continue',
    failureSet: plan.failureMode
      ? { mode: plan.failureMode, extra: plan.failureExtra ?? true }
      : null,
    restSec: plan.restSec,
    warmupSets: Array.from({ length: warmupCount }, () => ({ load: 0, reps: 0 })),
  };
}
