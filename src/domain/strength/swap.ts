import { MUSCLE_GROUPS, groupOfMuscle, type MuscleGroupKey } from './muscles';

export { MUSCLE_GROUPS, groupLabel, type MuscleGroupKey } from './muscles';

/** The part of an exercise a swap cares about: its main muscle. */
export interface SwapItem {
  id: string;
  /** The main muscle comes first. */
  muscles: readonly string[];
}

/** The group of the main muscle, or undefined for a muscle with no group. */
export function groupOf(item: Pick<SwapItem, 'muscles'>): MuscleGroupKey | undefined {
  return groupOfMuscle(item.muscles[0]);
}

export const SIMILAR_LIMIT = 3;
export const GROUP_LIMIT = 4;

/**
 * Up to three exercises that work the same main muscle as `current`. Same exact muscle comes
 * first, then the rest of its group. `pool` is already in preference order (favorites first),
 * so the order is kept. The current exercise is never in the result.
 */
export function similarTo<T extends SwapItem>(
  current: SwapItem,
  pool: readonly T[],
  limit = SIMILAR_LIMIT,
): T[] {
  const group = groupOf(current);
  if (!group) return [];
  const others = pool.filter((p) => p.id !== current.id && groupOf(p) === group);
  const exact = others.filter((p) => p.muscles[0] === current.muscles[0]);
  const rest = others.filter((p) => p.muscles[0] !== current.muscles[0]);
  return [...exact, ...rest].slice(0, limit);
}

/** Groups that have at least one exercise to offer, in the fixed display order. */
export function groupsWithFit(
  pool: readonly SwapItem[],
): { key: MuscleGroupKey; label: string }[] {
  const have = new Set(pool.map(groupOf));
  return MUSCLE_GROUPS.filter((g) => have.has(g.key)).map(({ key, label }) => ({
    key,
    label,
  }));
}

export const inGroup = <T extends SwapItem>(
  pool: readonly T[],
  key: MuscleGroupKey,
): T[] => pool.filter((p) => groupOf(p) === key);
