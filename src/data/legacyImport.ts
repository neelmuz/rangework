import { z } from 'zod';
import { BackupError, formatPath, type BackupIssue } from './backupError';
import { seedStretches } from './seed';
import {
  APP_ID,
  SCHEMA_VERSION,
  TABLE_NAMES,
  routineRowSchema,
  stretchExerciseSchema,
  type Backup,
  type BackupData,
} from './schemas';

// Kick Range 1.2 format: { version: 1, custom, routines[7], adaptive? }.
// Mirrors the checks in legacy/model.js > validate.

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((s) => Number.isFinite(Date.parse(s)), 'not a real date');

const legacyAdaptiveSchema = z.object({
  start: isoDate,
  levels: z.array(z.number().int().min(0).max(3)).length(7),
  generatedWeek: z.number().int().min(1).max(10000),
  manual: z.array(z.boolean()).length(7),
  feedback: z.record(
    z.string().regex(/^\d+$/),
    z.record(
      z.string().regex(/^[0-6]$/),
      z.object({ rating: z.enum(['easy', 'right', 'hard']), pain: z.boolean() }),
    ),
  ),
});

const legacySchema = z.object({
  version: z.literal(1),
  custom: z.record(z.string(), stretchExerciseSchema.omit({ id: true })).refine(
    (c) => Object.keys(c).length <= 200,
    'a backup can contain up to 200 custom exercises',
  ),
  routines: z.array(z.array(z.unknown()).max(60)).length(7),
  adaptive: legacyAdaptiveSchema.optional(),
});

export function isKickRangeBackup(raw: unknown): boolean {
  return (
    typeof raw === 'object' &&
    raw !== null &&
    (raw as { version?: unknown }).version === 1 &&
    Array.isArray((raw as { routines?: unknown }).routines)
  );
}

function emptyData(): BackupData {
  return Object.fromEntries(TABLE_NAMES.map((t) => [t, []])) as unknown as BackupData;
}

export function fromKickRange(raw: unknown, now: Date = new Date()): Backup {
  const parsed = legacySchema.safeParse(raw);
  if (!parsed.success) {
    throw new BackupError(
      parsed.error.issues.map((i) => ({
        section: String(i.path[0] ?? 'file'),
        path: formatPath(i.path),
        message: i.message,
      })),
    );
  }
  const legacy = parsed.data;
  const issues: BackupIssue[] = [];
  const stamp = now.toISOString();

  const customIds = Object.keys(legacy.custom);
  for (const id of customIds) {
    if (!/^custom_[a-zA-Z0-9_-]{1,80}$/.test(id)) {
      issues.push({ section: 'custom', path: id, message: 'custom exercise id is not valid' });
    }
  }
  const knownIds = new Set([...seedStretches().map((s) => s.id), ...customIds]);

  const data = emptyData();
  data.stretchExercises = customIds.map((id) => ({ id, ...legacy.custom[id] }));

  const manual = legacy.adaptive?.manual ?? Array<boolean>(7).fill(true);
  legacy.routines.forEach((rows, region) => {
    const out = rows.map((raw, i) => {
      const r = routineRowSchema.safeParse(raw);
      if (!r.success || !knownIds.has(r.data.id)) {
        issues.push({
          section: 'routines',
          path: `[${region}][${i}]`,
          message: 'a routine contains an unknown exercise or invalid timer settings',
        });
        return null;
      }
      return { ...r.data, rest: 0 };
    });
    data.stretchRoutines.push({
      region,
      rows: out.filter((r) => r !== null),
      manual: manual[region],
      updatedAt: stamp,
    });
  });

  if (legacy.adaptive) {
    const a = legacy.adaptive;
    data.profile.push({
      id: 'me',
      goalRegions: [],
      goalTags: [],
      bands: a.levels,
      stretchTarget: 7,
      stretchMinutes: 15,
      liftTarget: 3,
      preferredLiftDays: [],
      experience: 'new',
      equipment: { keys: [] },
    });
    data.meta.push({ id: 'app', schemaVersion: SCHEMA_VERSION, stretchStartDate: a.start });
    for (const [week, days] of Object.entries(a.feedback)) {
      for (const [day, f] of Object.entries(days)) {
        data.stretchFeedback.push({
          id: `legacy-w${week}-r${day}`,
          week: Number(week),
          region: Number(day),
          rating: f.rating,
          pain: f.pain,
        });
      }
    }
  }

  if (issues.length) throw new BackupError(issues);
  return { app: APP_ID, schemaVersion: SCHEMA_VERSION, exportedAt: stamp, data };
}
