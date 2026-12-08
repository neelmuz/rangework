import { countsAsWork, type SetKind } from './e1rm';

/** Hard sets per muscle (TRAINING_RULES 3). A working set counts 1 for each primary muscle. */
export function weeklySetsPerMuscle(
  sets: ReadonlyArray<{ exerciseId: string; kind: SetKind; done: boolean }>,
  exercises: Readonly<Record<string, { primaryMuscles: readonly string[] }>>,
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of sets) {
    if (!countsAsWork(s)) continue;
    for (const muscle of exercises[s.exerciseId]?.primaryMuscles ?? []) {
      out[muscle] = (out[muscle] ?? 0) + 1;
    }
  }
  return out;
}
