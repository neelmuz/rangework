import { groupLabel, groupOfMuscle, type MuscleGroupKey } from '../../domain/strength/muscles';

/** The muscle groups an exercise works, main one first, without repeats. */
export function muscleLine(muscles: readonly string[]): string {
  const seen: MuscleGroupKey[] = [];
  for (const m of muscles) {
    const g = groupOfMuscle(m);
    if (g && !seen.includes(g)) seen.push(g);
  }
  return seen.map((g) => groupLabel(g)).join(', ');
}
