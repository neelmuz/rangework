import { useLiveQuery } from 'dexie-react-hooks';
import { loadLiftData } from '../../data/lift';
import type { LiftData } from '../../data/liftContext';

/** Live read of everything the lift screens need. Undefined while it first loads. */
export function useLiftData(): LiftData | undefined {
  return useLiveQuery(() => loadLiftData(), []);
}
