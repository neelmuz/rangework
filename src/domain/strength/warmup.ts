import { roundToIncrement } from '../units';

export interface WarmupSet {
  load: number;
  reps: number;
}

// The ramp from TRAINING_RULES 4.5: the lightest load for 8, then about 50, 70 and 85 percent
// of the working load for 5, 3 and 1.
const RAMP = [
  { fraction: 0.5, reps: 5 },
  { fraction: 0.7, reps: 3 },
  { fraction: 0.85, reps: 1 },
] as const;

/**
 * Warm-up sets for the first compound lift in phase 3. Steps below the lightest load are
 * skipped, and so is any step that repeats the one before it or reaches the working load.
 * Warm-up sets never count toward volume.
 */
export function warmupSets(
  workingLoad: number,
  lightest: number,
  increment: number,
): WarmupSet[] {
  if (!(workingLoad > lightest) || !(increment > 0)) return [];
  const sets: WarmupSet[] = [{ load: lightest, reps: 8 }];
  for (const step of RAMP) {
    const load = roundToIncrement(workingLoad * step.fraction, increment, 'nearest');
    const previous = sets[sets.length - 1].load;
    if (load < lightest || load <= previous || load >= workingLoad) continue;
    sets.push({ load, reps: step.reps });
  }
  return sets;
}
