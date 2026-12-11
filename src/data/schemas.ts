import { z } from 'zod';
import { isISODate } from '../domain/dates';
import { ACCENTS } from '../config/app';
import { LEGACY_ACCENTS } from '../styles/presets';
import { BAR_KINDS, DEFAULT_PROGRAM } from '../config/program';
import { DEFAULT_INCREMENTS, INCREMENT_CLASSES, KG_PER_LB } from '../domain/units';

/** 2 adds the injuries and liftSummaries tables. Version 1 files still import. */
export const SCHEMA_VERSION = 2;
export const APP_ID = 'Rangework';

const isoDate = z.string().refine(isISODate, 'expected a real date as YYYY-MM-DD');
const isoDateTime = z
  .string()
  .refine(
    (s) => /^\d{4}-\d{2}-\d{2}T/.test(s) && !Number.isNaN(Date.parse(s)),
    'expected a date and time such as 2026-12-08T10:00:00.000Z',
  );

const LOAD_MESSAGE = 'loadKg must be present and match load and unit';

/** A stored weight carries its canonical kg value, and the two agree. */
function loadMatchesKg(row: {
  load?: number;
  unit: 'kg' | 'lb';
  loadKg?: number;
}): boolean {
  if (row.load === undefined) return true;
  if (row.loadKg === undefined) return false;
  const expected = row.unit === 'kg' ? row.load : row.load * KG_PER_LB;
  return Math.abs(row.loadKg - expected) <= 0.05;
}
const weightUnit = z.enum(['kg', 'lb']);
const region = z.number().int().min(0).max(6);
const band = z.number().int().min(0).max(3);

// Stretch sides follow the legacy rule: one of the single labels, or Left then Right.
const SINGLE_SIDES = ['Both', 'Alternate', '30s each leg', '30s each foot'];
export const sidesSchema = z
  .array(z.string())
  .refine(
    (s) =>
      (s.length === 1 && SINGLE_SIDES.includes(s[0])) ||
      (s.length === 2 && s[0] === 'Left' && s[1] === 'Right'),
    'invalid sides',
  );

export const routineRowSchema = z.object({
  id: z.string().min(1),
  secs: z.number().int().min(5).max(600),
  rest: z.number().int().min(0).max(300),
  rounds: z.number().int().min(1).max(10),
  sides: sidesSchema,
});

const text = (max: number) => z.string().max(max);

const trackFlags = z.object({ lift: z.boolean(), stretch: z.boolean() });

export const profileSchema = z.object({
  id: z.literal('me'),
  goalRegions: z.array(region),
  goalTags: z.array(z.string()),
  bands: z.array(band).length(7),
  stretchTarget: z.number().int().min(1).max(7),
  stretchMinutes: z.union([z.literal(10), z.literal(15), z.literal(20)]),
  liftTarget: z.number().int().min(0).max(6),
  preferredLiftDays: z.array(z.number().int().min(0).max(6)),
  experience: z.enum(['new', 'experienced']),
  equipment: z.object({
    keys: z.array(z.string()),
    // Dumbbell values are in `unit`. Their step is the smallest dumbbell jump.
    unit: weightUnit.optional(),
    dumbbellMax: z.number().positive().optional(),
    dumbbellStep: z.number().positive().optional(),
  }),
  // Which tracks the user wants now. Old rows and backups have neither field, so both default on.
  tracks: trackFlags.default({ lift: true, stretch: true }),
  // False while a track was skipped in onboarding and has not been set up since.
  setup: trackFlags.default({ lift: true, stretch: true }),
});

const incrementValues = z.object(
  Object.fromEntries(INCREMENT_CLASSES.map((c) => [c, z.number().positive()])) as Record<
    (typeof INCREMENT_CLASSES)[number],
    z.ZodNumber
  >,
);

const phaseSchema = z.object({
  sets: z.number().int().min(1).max(10),
  reps: z.number().int().min(1).max(30),
  weeks: z.number().int().min(1).max(52).optional(),
});

const programSchema = z.object({
  phases: z.tuple([phaseSchema, phaseSchema, phaseSchema]),
  failureFrequency: z.enum(['every_other', 'every', 'off']),
  exercisesPerSession: z.union([z.literal(3), z.literal(4)]),
  restSec: z.object({
    early: z.number().int().min(0).max(600),
    phase3Compound: z.number().int().min(0).max(600),
    phase3Isolation: z.number().int().min(0).max(600),
    ladder: z.number().int().min(0).max(600),
  }),
  phaseJump: z.object({
    toPhase2: z.number().min(1).max(2),
    toPhase3: z.number().min(1).max(2),
  }),
});

// Fields added after the first release carry defaults, so older rows and backups still parse.
export const settingsSchema = z.object({
  id: z.literal('app'),
  theme: z.enum(['system', 'light', 'dark']),
  // Older rows hold the retired ids green, teal, rust and slate. They map to the nearest preset.
  accent: z
    .preprocess((v) => (typeof v === 'string' ? (Object.hasOwn(LEGACY_ACCENTS, v) ? LEGACY_ACCENTS[v] : v) : v), z.enum(ACCENTS))
    .default('sage'),
  textSize: z.enum(['small', 'default', 'large']).default('default'),
  units: weightUnit,
  weekStart: z.enum(['monday', 'sunday']),
  increments: z
    .object({ kg: incrementValues, lb: incrementValues })
    .default(() => structuredClone(DEFAULT_INCREMENTS)),
  autoAdvance: z.boolean(),
  sound: z.boolean(),
  vibration: z.boolean(),
  /** One weight box per exercise sets every working set. Old rows and backups read as on. */
  sameLoadAllSets: z.boolean().default(true),
  /** The bar used for barbell lifts. Old rows and backups read as a standard bar. */
  bar: z.enum(BAR_KINDS).default('standard'),
  stretchWarmupSec: z.number().int().min(0).max(600).default(300),
  defaultHoldSec: z.number().int().min(5).max(600).default(30),
  backupReminderDays: z.union([z.literal(0), z.literal(14), z.literal(30)]).default(14),
  checkInWeeks: z
    .union([z.literal(0), z.literal(4), z.literal(6), z.literal(8)])
    .default(4),
  favoriteExercises: z.array(z.string()).default([]),
  hiddenExercises: z.array(z.string()).default([]),
  program: programSchema.default(() => structuredClone(DEFAULT_PROGRAM)),
});

export const metaSchema = z.object({
  id: z.literal('app'),
  schemaVersion: z.number().int(),
  programStartDate: isoDate.optional(),
  stretchStartDate: isoDate.optional(),
  /** The date of the first lift session. Program week 1 is the calendar week that holds it. */
  liftStartDate: isoDate.optional(),
  // Bands from a Kick Range file when no profile exists yet. Onboarding can offer them.
  importedBands: z.array(band).length(7).optional(),
  lastBackupAt: isoDateTime.optional(),
  onboardedAt: isoDateTime.optional(),
  /** Set once the app has asked the browser for persistent storage. */
  persistAskedAt: isoDateTime.optional(),
});

export const stretchExerciseSchema = z.object({
  id: z.string().regex(/^custom_[a-zA-Z0-9_-]{1,80}$/),
  name: text(100).refine((s) => s.trim().length > 0, 'name is empty'),
  target: text(100),
  kind: z.enum(['Hold', 'Dynamic']),
  secs: z.number().int().min(5).max(600),
  sides: sidesSchema,
  cues: z.array(text(500).min(1)).min(1).max(20),
  feel: text(500),
  easy: text(500),
  avoid: text(500),
  pose: z.string().min(1),
});

export const stretchRoutineSchema = z.object({
  region,
  rows: z.array(routineRowSchema).max(60),
  manual: z.boolean(),
  updatedAt: isoDateTime,
});

export const stretchSessionSchema = z.object({
  id: z.string().min(1),
  date: isoDate,
  region,
  rows: z.array(routineRowSchema),
  // Quick full body sessions do not belong to one region and do not move the rotation. Missing means false.
  quick: z.boolean().optional(),
  // A cool-down matched to the day's lift. Stored with quick true, so it does not move the rotation.
  paired: z.boolean().optional(),
  durationSec: z.number().int().min(0),
  completed: z.boolean(),
});

export const stretchFeedbackSchema = z.object({
  id: z.string().min(1),
  week: z.number().int().min(1).max(10000),
  region,
  rating: z.enum(['easy', 'right', 'hard']),
  pain: z.boolean(),
  date: isoDate.optional(),
});

export const strengthExerciseSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  focus: z.enum(['push', 'pull', 'legs', 'core']),
  primaryMuscles: z.array(z.string()),
  equipment: z.array(z.string()),
  kind: z.enum(['compound', 'isolation']),
  incrementClass: z.string(),
  location: z.enum(['gym', 'home', 'both']),
  failureSetMode: z.enum(['true', 'technical']),
  scheme: z.enum(['load', 'reps', 'band_level', 'ladder']),
  cues: z.array(z.string()),
  homeAlternatives: z.array(z.string()).default([]),
  ladder: z.string().optional(),
  fromOwnerRoutine: z.boolean().optional(),
  custom: z.literal(true).optional(),
});

export const exerciseStateSchema = z
  .object({
    exerciseId: z.string().min(1),
    load: z.number().min(0).optional(),
    unit: weightUnit,
    loadKg: z.number().min(0).optional(),
    // Bodyweight work: target reps per set, or target seconds for a hold. Load work: unused.
    progress: z.number().min(0),
    stallCount: z.number().int().min(0),
    lastIncreaseDate: isoDate.optional(),
    notes: z.string(),
    ladderLevel: z.number().int().min(1).optional(),
    bandLevel: z.number().int().min(0).optional(),
    /** The program phase the stored load belongs to. */
    phase: z.number().int().min(1).optional(),
    /** The load actually lifted in the last session. A phase jump starts from it. */
    lastWorkingLoad: z.number().min(0).optional(),
  })
  .refine(loadMatchesKg, { message: LOAD_MESSAGE, path: ['loadKg'] });

/** What a session exercise was started with. Finishing the session judges it by this. */
export const sessionPlanSchema = z.object({
  phase: z.number().int().min(1).max(3),
  week: z.number().int().min(1),
  scheme: z.enum(['load', 'reps', 'band_level', 'ladder']),
  /** Regular sets. */
  sets: z.number().int().min(0),
  /** Sets that must reach the target. */
  targetSets: z.number().int().min(0),
  /** Target reps per set, or seconds for a hold. */
  reps: z.number().int().min(0),
  measure: z.enum(['reps', 'hold']),
  unit: weightUnit,
  load: z.number().min(0).optional(),
  bandLevel: z.number().int().min(0).max(3).optional(),
  ladderLevel: z.number().int().min(1).optional(),
  restSec: z.number().int().min(0),
  failureMode: z.enum(['failure', 'technical', 'max_good_form']).optional(),
  /** True when the failure set comes after the regular sets. */
  failureExtra: z.boolean().optional(),
  /** True when the user had to pick a starting load, band or ladder level. */
  needsStart: z.boolean(),
});

export const liftSessionSchema = z.object({
  id: z.string().min(1),
  date: isoDate,
  location: z.enum(['gym', 'home']),
  focus: z.enum(['push', 'pull', 'legs', 'core']),
  startedAt: isoDateTime,
  endedAt: isoDateTime.optional(),
  status: z.enum(['active', 'done']),
  exercises: z.array(
    z.object({
      exerciseId: z.string().min(1),
      effort: z.enum(['easy', 'solid', 'hard', 'missed']).optional(),
      plan: sessionPlanSchema.optional(),
    }),
  ),
  /**
   * The exercise state each exercise had before this session was finished. Deleting the session
   * puts it back when this was the latest session for the exercise. Missing on older sessions.
   */
  stateBefore: z
    .array(
      z.object({ exerciseId: z.string().min(1), row: exerciseStateSchema.nullable() }),
    )
    .optional(),
});

export const liftSetSchema = z
  .object({
    id: z.string().min(1),
    sessionId: z.string().min(1),
    exerciseId: z.string().min(1),
    order: z.number().int().min(0),
    kind: z.enum(['warmup', 'working', 'failure']),
    reps: z.number().int().min(0),
    load: z.number().min(0),
    unit: weightUnit,
    loadKg: z.number().min(0),
    done: z.boolean(),
  })
  .refine(loadMatchesKg, { message: LOAD_MESSAGE, path: ['loadKg'] });

const dayMark = z.object({ date: isoDate, track: z.enum(['lift', 'stretch']) });

export const weekPlanSchema = z.object({
  weekStart: isoDate,
  liftTarget: z.number().int().min(0).max(6).optional(),
  stretchTarget: z.number().int().min(0).max(7).optional(),
  days: z.array(dayMark),
  // What the user changed. Older rows have none of these, so they default to empty.
  /** Sessions placed on a day by hand. */
  pinned: z.array(dayMark).default([]),
  /** Days a track must skip. A rest day blocks both tracks. */
  blocked: z.array(dayMark).default([]),
  /** When the user confirmed this week's plan. */
  setUpAt: z.string().optional(),
});

export const checkInSchema = z.object({
  id: z.string().min(1),
  date: isoDate,
  bands: z.array(band).length(7),
  measurements: z.object({
    unit: z.enum(['in', 'cm']),
    sitReach: z.number().optional(),
    fingertipFloor: z.number().optional(),
    frontSplit: z.number().optional(),
    sideSplit: z.number().optional(),
  }),
});

/** An exercise or stretch the user cannot do. It lasts until cleared. */
export const injurySchema = z.object({
  /** "lift:<id>" or "stretch:<id>", so one item has one flag. */
  id: z.string().regex(/^(lift|stretch):.+$/),
  kind: z.enum(['lift', 'stretch']),
  itemId: z.string().min(1),
  flaggedOn: isoDate,
  /** When to ask how it feels. Missing means no check-in. */
  reviewOn: isoDate.optional(),
  note: text(300).optional(),
});

/**
 * The counted sets of one exercise in one session, kept after the per-set rows are removed.
 * Only working and failure sets that were done are kept, with the fields that records, e1RM and
 * charts read, so those results are the same before and after.
 */
export const liftSummarySchema = z
  .object({
    /** "<sessionId>:<exerciseId>". */
    id: z.string().min(1),
    sessionId: z.string().min(1),
    exerciseId: z.string().min(1),
    /** The session date. */
    date: isoDate,
    /** When the session started. History cut-offs and same-day order use it. */
    startedAt: isoDateTime,
    /** The ladder level of a ladder exercise, which records are keyed on. */
    ladderLevel: z.number().int().min(1).optional(),
    sets: z.array(
      z.object({
        kind: z.enum(['working', 'failure']),
        reps: z.number().int().min(0),
        loadKg: z.number().min(0),
      }),
    ),
  })
  .refine((s) => s.id === `${s.sessionId}:${s.exerciseId}`, {
    message: 'id must be sessionId:exerciseId',
    path: ['id'],
  });

/** One entry per Dexie table. The key is the table name used in the backup file. */
export const TABLE_SCHEMAS = {
  profile: profileSchema,
  settings: settingsSchema,
  meta: metaSchema,
  stretchExercises: stretchExerciseSchema,
  stretchRoutines: stretchRoutineSchema,
  stretchSessions: stretchSessionSchema,
  stretchFeedback: stretchFeedbackSchema,
  strengthExercises: strengthExerciseSchema,
  exerciseState: exerciseStateSchema,
  liftSessions: liftSessionSchema,
  liftSets: liftSetSchema,
  weekPlans: weekPlanSchema,
  checkIns: checkInSchema,
  injuries: injurySchema,
  liftSummaries: liftSummarySchema,
} as const;

export type TableName = keyof typeof TABLE_SCHEMAS;
export const TABLE_NAMES = Object.keys(TABLE_SCHEMAS) as TableName[];

export type Profile = z.infer<typeof profileSchema>;
export type SettingsRow = z.infer<typeof settingsSchema>;
export type Meta = z.infer<typeof metaSchema>;
export type StretchExercise = z.infer<typeof stretchExerciseSchema>;
export type StretchRoutine = z.infer<typeof stretchRoutineSchema>;
export type StretchSession = z.infer<typeof stretchSessionSchema>;
export type StretchFeedback = z.infer<typeof stretchFeedbackSchema>;
export type StrengthExercise = z.infer<typeof strengthExerciseSchema>;
export type ExerciseState = z.infer<typeof exerciseStateSchema>;
export type LiftSession = z.infer<typeof liftSessionSchema>;
export type SessionPlan = z.infer<typeof sessionPlanSchema>;
export type LiftSet = z.infer<typeof liftSetSchema>;
export type WeekPlan = z.infer<typeof weekPlanSchema>;
export type CheckIn = z.infer<typeof checkInSchema>;
export type Injury = z.infer<typeof injurySchema>;
export type LiftSummary = z.infer<typeof liftSummarySchema>;

export type BackupData = { [K in TableName]: z.infer<(typeof TABLE_SCHEMAS)[K]>[] };

/** The file format. A Rangework file always carries every table. */
export interface Backup {
  app: typeof APP_ID;
  schemaVersion: number;
  exportedAt: string;
  data: BackupData;
}

/** Small changes a legacy file makes to rows it does not own. */
export interface ImportPatches {
  stretchStartDate?: string;
  bands?: number[];
}

/**
 * A validated backup ready to import. `present` lists the tables the file owns.
 * Import only touches those tables, so a partial file cannot wipe the rest.
 */
export interface ParsedBackup extends Backup {
  present: TableName[];
  patches?: ImportPatches;
}

export const backupEnvelopeSchema = z.object({
  app: z.literal(APP_ID),
  schemaVersion: z.number().int().min(1),
  exportedAt: isoDateTime,
  data: z.record(z.string(), z.unknown()),
});
