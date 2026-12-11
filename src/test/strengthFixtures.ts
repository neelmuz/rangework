import { DEFAULT_PROGRAM } from '../config/program';
import { LADDERS, STRENGTH_EXERCISES } from '../data/seed';
import type { PickExercise } from '../domain/strength/picker';
import type { StrengthExerciseInfo, EngineContext } from '../domain/strength/types';
import { DEFAULT_INCREMENTS } from '../domain/units';

/** A seed exercise in the shape the engine takes. */
export function ex(id: string): StrengthExerciseInfo {
  const e = STRENGTH_EXERCISES.find((x) => x.id === id);
  if (!e) throw new Error(`No seed exercise ${id}`);
  return {
    id: e.id,
    kind: e.kind,
    scheme: e.scheme,
    failureSetMode: e.failureSetMode,
    incrementClass: e.incrementClass,
    equipment: e.equipment,
    ladder: e.ladder,
  };
}

/** The default engine context: pounds, the owner's program, Monday weeks, the seed ladders. */
export function ctx(over: Partial<EngineContext> = {}): EngineContext {
  return {
    program: DEFAULT_PROGRAM,
    increments: DEFAULT_INCREMENTS,
    unit: 'lb',
    weekStart: 'monday',
    ladders: LADDERS,
    ...over,
  };
}

/** The first 61 seed entries are the original catalog. Phase 11 appended more after them. */
export const ORIGINAL_COUNT = 61;

/**
 * The original catalog in the shape the picker takes. The picker tests were written against it,
 * so they keep this fixed. Coverage of the full seed is tested in seed.test.ts.
 */
export const CATALOG: PickExercise[] = STRENGTH_EXERCISES.slice(0, ORIGINAL_COUNT).map(
  (e) => ({
    ...ex(e.id),
    focus: e.focus,
    primaryMuscles: e.primaryMuscles,
    location: e.location,
    homeAlternatives: e.homeAlternatives,
  }),
);

export const byId = (id: string) => {
  const found = CATALOG.find((e) => e.id === id);
  if (!found) throw new Error('No seed exercise ' + id);
  return found;
};
