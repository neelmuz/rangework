import type { WeekStart, WeightUnit } from '../../config/app';
import type { BarKind, ProgramConfig } from '../../config/program';
import type { Increments } from '../units';
import type { Scheme } from './program';

export type Effort = 'easy' | 'solid' | 'hard' | 'missed';
export type Measure = 'reps' | 'hold';

export interface LadderLevel {
  level: number;
  name: string;
  measure: string;
}
/** Bodyweight ladders by key, as in the strength seed. */
export type Ladders = Readonly<Record<string, ReadonlyArray<LadderLevel>>>;

/** The parts of an exercise the engine reads. A seed or custom exercise fits. */
export interface StrengthExerciseInfo {
  id: string;
  kind: 'compound' | 'isolation';
  scheme: Scheme;
  failureSetMode: 'true' | 'technical';
  incrementClass: string;
  equipment: readonly string[];
  ladder?: string;
}

/**
 * What the app remembers about one exercise between sessions. It maps onto a row of the
 * `exerciseState` table.
 */
export interface ExerciseProgress {
  /** The unit `load` and `lastWorkingLoad` are in. */
  unit: WeightUnit;
  /** The load for the next session (load work). */
  load?: number;
  /** The load actually lifted last time. A phase jump starts from it. */
  lastWorkingLoad?: number;
  /** The program phase the stored load belongs to. */
  phase?: number;
  /** Sessions with missed reps in a row. */
  stallCount: number;
  lastIncreaseDate?: string;
  /** Bodyweight ladder level, 1 and up. */
  ladderLevel?: number;
  /** Bodyweight work: target reps per set, or seconds for a hold. */
  target?: number;
  /** Band work: 0 light, 1 medium, 2 heavy, 3 extra heavy. */
  bandLevel?: number;
}

/** What the rules need to know that is not about one exercise. */
export interface EngineContext {
  program: ProgramConfig;
  increments: Increments;
  /** The unit loads are logged in. */
  unit: WeightUnit;
  equipment?: { unit?: WeightUnit; dumbbellStep?: number };
  /** The bar the user trains with. Missing means a standard bar. */
  bar?: BarKind;
  weekStart: WeekStart;
  ladders: Ladders;
}
