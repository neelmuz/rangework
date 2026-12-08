export const REGION_COUNT = 7;

/**
 * The region to suggest next. After a session it is the following region, wrapping from 6 to 0.
 * With no history it is the first goal region, or region 0. Weekly targets and goal weighting
 * arrive with the schedule engine.
 */
export function suggestRegion(
  lastRegion: number | undefined,
  goalRegions: number[],
): number {
  if (lastRegion === undefined) {
    return goalRegions.length > 0 ? Math.min(...goalRegions) : 0;
  }
  return (lastRegion + 1) % REGION_COUNT;
}
