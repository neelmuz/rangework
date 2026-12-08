import { STRETCH_REGIONS, seedStretches } from '../data/seed';
import type { ExerciseLookup } from '../domain/stretch/routine';

/** The 45 seed stretches in the shape the domain code takes. */
export const SEED_LOOKUP: ExerciseLookup = Object.fromEntries(
  seedStretches().map((s) => [
    s.id,
    { name: s.name, kind: s.kind, secs: s.secs, sides: s.sides },
  ]),
);

/** Pools for the 7 regions: region, then band, then stretch ids. */
export const SEED_POOLS = STRETCH_REGIONS.map((r) => r.pools);

/** A made-up lookup with long holds, to force the time cap. */
export const LONG_LOOKUP: ExerciseLookup = {
  a: { name: 'A', kind: 'Hold', secs: 30, sides: ['Left', 'Right'] },
  b: { name: 'B', kind: 'Hold', secs: 30, sides: ['Left', 'Right'] },
  c: { name: 'C', kind: 'Hold', secs: 30, sides: ['Left', 'Right'] },
  d: { name: 'D', kind: 'Hold', secs: 30, sides: ['Left', 'Right'] },
  e: { name: 'E', kind: 'Hold', secs: 30, sides: ['Left', 'Right'] },
};
