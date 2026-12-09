/** The fields a program restart touches. Other fields on the row stay as they are. */
export interface RestartFields {
  load?: number;
  lastWorkingLoad?: number;
  phase?: number;
  stallCount: number;
  lastIncreaseDate?: string;
}

/**
 * Progress for a new cycle. The current load is the new baseline, so the first phase 1
 * session starts from it. Phase, stall count and the last increase date start over.
 * Ladder level, band level and bodyweight targets stay, because they are the baseline too.
 */
export function restartProgress<T extends RestartFields>(p: T): T {
  return {
    ...p,
    lastWorkingLoad: p.load,
    phase: 1,
    stallCount: 0,
    lastIncreaseDate: undefined,
  };
}
