import type { StrengthExercise } from '../../data/schemas';

/** Case-insensitive search over name and muscles. An empty query keeps everything. */
export function searchExercises(
  items: readonly StrengthExercise[],
  query: string,
): StrengthExercise[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...items];
  return items.filter((e) =>
    `${e.name} ${e.primaryMuscles.join(' ').replace(/_/g, ' ')}`
      .toLowerCase()
      .includes(q),
  );
}
