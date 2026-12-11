import { z } from 'zod';
import stretchJson from '../../seed/stretch-library.json';
import strengthJson from '../../seed/strength-exercises.json';
import { MUSCLE_GROUPS } from '../domain/strength/muscles';
import { db } from './db';
import { sidesSchema, strengthExerciseSchema, type StrengthExercise } from './schemas';

// Bundled, read-only seeds. Custom items live in Dexie and merge in on read.

const seedStretchSchema = z.object({
  name: z.string(),
  target: z.string(),
  kind: z.enum(['Hold', 'Dynamic']),
  secs: z.number().int(),
  sides: sidesSchema,
  cues: z.array(z.string()),
  feel: z.string(),
  easy: z.string(),
  avoid: z.string(),
  source: z.string().nullable(),
  pose: z.string(),
  level: z.number().int(),
  /** Muscle group keys the stretch targets. At least one. */
  muscles: z.array(z.enum(MUSCLE_GROUPS.map((g) => g.key) as [string, ...string[]])).min(1),
});

const regionSchema = z.object({
  index: z.number().int().min(0).max(6),
  title: z.string(),
  region: z.string(),
  defaultIds: z.array(z.string()),
  bandHints: z.array(z.string()).length(4),
  pools: z.array(z.array(z.string())).length(4),
});

const stretchLibrarySchema = z.object({
  sources: z.record(z.string(), z.tuple([z.string(), z.string()])),
  exercises: z.record(z.string(), seedStretchSchema),
  regions: z.array(regionSchema).length(7),
  bands: z.array(z.string()).length(4),
});

const ladderSchema = z.record(
  z.string(),
  z.array(z.object({ level: z.number().int(), name: z.string(), measure: z.string() })),
);

const strengthLibrarySchema = z.object({
  equipmentKeys: z.array(z.string()),
  exercises: z.array(strengthExerciseSchema),
  ladders: ladderSchema,
});

const stretch = stretchLibrarySchema.parse(stretchJson);
const strength = strengthLibrarySchema.parse(strengthJson);

export type SeedStretch = z.infer<typeof seedStretchSchema>;
export interface StretchItem extends SeedStretch {
  id: string;
  custom: boolean;
}

export const STRETCH_SOURCES = stretch.sources;
export const STRETCH_REGIONS = stretch.regions;
export const BANDS = stretch.bands;
export const EQUIPMENT_KEYS = strength.equipmentKeys;
export const STRENGTH_EXERCISES: readonly StrengthExercise[] = strength.exercises;
export const LADDERS = strength.ladders;

export function seedStretches(): StretchItem[] {
  return Object.entries(stretch.exercises).map(([id, e]) => ({
    ...e,
    id,
    custom: false,
  }));
}

/** Seed stretches plus the user's custom ones. */
export async function allStretches(): Promise<StretchItem[]> {
  const custom = await db.stretchExercises.toArray();
  return [
    ...seedStretches(),
    ...custom.map((c) => ({ ...c, source: null, level: 0, muscles: [], custom: true })),
  ];
}

/** Seed strength exercises plus the user's custom ones. */
export async function allStrengthExercises(): Promise<StrengthExercise[]> {
  const custom = await db.strengthExercises.toArray();
  return [...STRENGTH_EXERCISES, ...custom];
}
