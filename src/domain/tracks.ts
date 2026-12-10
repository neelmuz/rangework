// Which tracks (lift, stretch) the user has switched on. Pure logic, no storage.

export type TrackName = 'lift' | 'stretch';
export interface Tracks {
  lift: boolean;
  stretch: boolean;
}

export const ALL_ON: Tracks = { lift: true, stretch: true };

/** At least one track stays on. An empty answer turns both back on. */
export function normalizeTracks(t: Tracks): Tracks {
  return t.lift || t.stretch ? { lift: t.lift, stretch: t.stretch } : { ...ALL_ON };
}

/** A track can be turned off only while the other one is on. */
export function canTurnOff(t: Tracks, which: TrackName): boolean {
  const other: TrackName = which === 'lift' ? 'stretch' : 'lift';
  return t[other];
}

export function onTracks(t: Tracks): TrackName[] {
  return (['lift', 'stretch'] as const).filter((k) => t[k]);
}
