// The owner's strength program as editable numbers (TRAINING_RULES 1, 2 and 4). The Program
// settings screen edits these in a later phase. The defaults are the owner's plan and the
// app conventions that turn it into numbers.

export type FailureFrequency = 'every_other' | 'every' | 'off';

export interface PhaseConfig {
  sets: number;
  reps: number;
  /** How many program weeks the phase lasts. The last phase runs until the program restarts. */
  weeks?: number;
}

export interface ProgramConfig {
  /** Phase 1, 2 and 3, in that order. */
  phases: [PhaseConfig, PhaseConfig, PhaseConfig];
  /** Extra final set to failure: every other program week (2, 4, 6 ...), every week, or never. */
  failureFrequency: FailureFrequency;
  /** How many exercises the picker proposes. */
  exercisesPerSession: 3 | 4;
  /** Rest between sets, in seconds. */
  restSec: {
    /** Phases 1 and 2. */
    early: number;
    phase3Compound: number;
    phase3Isolation: number;
    /** Bodyweight ladder work (RR rule). */
    ladder: number;
  };
  /** First load of a new phase is the last working load times this, rounded up. */
  phaseJump: { toPhase2: number; toPhase3: number };
}

export const DEFAULT_PROGRAM: ProgramConfig = {
  phases: [
    { weeks: 2, sets: 5, reps: 10 },
    { weeks: 3, sets: 4, reps: 8 },
    { sets: 5, reps: 5 },
  ],
  failureFrequency: 'every_other',
  exercisesPerSession: 4,
  restSec: { early: 90, phase3Compound: 180, phase3Isolation: 90, ladder: 90 },
  phaseJump: { toPhase2: 1.1, toPhase3: 1.1 },
};

/** Conventions for bodyweight work with no stated next level (TRAINING_RULES 6.2 and PROGRESS.md). */
export const BODYWEIGHT = {
  sets: 3,
  startReps: 5,
  /** Reps per set at which a ladder exercise moves up a level. */
  levelUpReps: 8,
  /** Bodyweight `reps` exercises with no ladder stop adding reps here. */
  noLadderCeiling: 12,
  /** Holds build from 10 s in steps of 5 s to 30 s, then move up. */
  startHoldSecs: 10,
  holdStepSecs: 5,
  levelUpHoldSecs: 30,
} as const;

/** Bar weight when a barbell exercise has no lighter load, by logging unit. */
export const BAR_WEIGHT = { lb: 45, kg: 20 } as const;

/** The bars the user can say they use. "none" means loads start at one increment. */
export const BAR_KINDS = ['standard', 'light', 'training', 'none'] as const;
export type BarKind = (typeof BAR_KINDS)[number];

export const BAR_LOADS: Record<BarKind, { lb: number; kg: number; label: string }> = {
  standard: { ...BAR_WEIGHT, label: 'Standard' },
  light: { lb: 35, kg: 15, label: 'Light' },
  training: { lb: 15, kg: 10, label: 'Training' },
  none: { lb: 0, kg: 0, label: 'No bar' },
};

/** The step of the starting load and shared weight boxes, by logging unit. */
export const START_STEP = { lb: 5, kg: 2.5 } as const;
