import type { z } from 'zod';
import type { Table } from 'dexie';
import { DEFAULT_SETTINGS } from '../config/app';
import { db } from './db';
import { todayISO } from '../domain/dates';
import { defaultDraft, draftToRows } from '../domain/onboarding';
import {
  SCHEMA_VERSION,
  TABLE_SCHEMAS,
  metaSchema,
  profileSchema,
  settingsSchema,
  type Meta,
  type Profile,
  type SettingsRow,
  type TableName,
} from './schemas';

/** Plain table access with zod validation on every write. No React. */
export function tableRepo<N extends TableName>(name: N) {
  type Row = z.infer<(typeof TABLE_SCHEMAS)[N]>;
  const schema = TABLE_SCHEMAS[name] as unknown as z.ZodType<Row>;
  const table = db[name] as unknown as Table<Row, unknown>;
  return {
    get: (key: unknown) => table.get(key as never),
    list: () => table.toArray(),
    put: async (row: Row) => {
      await table.put(schema.parse(row));
    },
    putMany: async (rows: Row[]) => {
      await table.bulkPut(rows.map((r) => schema.parse(r)));
    },
    remove: (key: unknown) => table.delete(key as never),
    clear: () => table.clear(),
  };
}

export const repos = {
  profile: tableRepo('profile'),
  settings: tableRepo('settings'),
  meta: tableRepo('meta'),
  stretchExercises: tableRepo('stretchExercises'),
  stretchRoutines: tableRepo('stretchRoutines'),
  stretchSessions: tableRepo('stretchSessions'),
  stretchFeedback: tableRepo('stretchFeedback'),
  strengthExercises: tableRepo('strengthExercises'),
  exerciseState: tableRepo('exerciseState'),
  liftSessions: tableRepo('liftSessions'),
  liftSets: tableRepo('liftSets'),
  weekPlans: tableRepo('weekPlans'),
  checkIns: tableRepo('checkIns'),
  injuries: tableRepo('injuries'),
  liftSummaries: tableRepo('liftSummaries'),
};

export async function getSettings(): Promise<SettingsRow> {
  const row = await db.settings.get('app');
  return settingsSchema.parse(row ?? { id: 'app', ...DEFAULT_SETTINGS });
}

export async function saveSettings(
  patch: Partial<Omit<SettingsRow, 'id'>>,
): Promise<SettingsRow> {
  // One transaction, so two quick changes queue up instead of overwriting each other.
  return db.transaction('rw', db.settings, async () => {
    const next = settingsSchema.parse({ ...(await getSettings()), ...patch });
    await db.settings.put(next);
    return next;
  });
}

export async function getMeta(): Promise<Meta> {
  const row = await db.meta.get('app');
  return metaSchema.parse(row ?? { id: 'app', schemaVersion: SCHEMA_VERSION });
}

export async function setMeta(patch: Partial<Omit<Meta, 'id'>>): Promise<Meta> {
  return db.transaction('rw', db.meta, async () => {
    const next = metaSchema.parse({ ...(await getMeta()), ...patch });
    await db.meta.put(next);
    return next;
  });
}

/** The saved profile, or a default one if onboarding has not run. */
export async function getProfile(now: Date = new Date()): Promise<Profile> {
  const row = await db.profile.get('me');
  if (row) return profileSchema.parse(row);
  return draftToRows(defaultDraft(), todayISO(now), now.toISOString()).profile;
}

type ProfilePatch = Partial<Omit<Profile, 'id'>>;

/**
 * Changes the profile. Pass a function to build the change from the stored row, so quick
 * edits stack instead of one overwriting another with a stale copy.
 */
export async function updateProfile(
  change: ProfilePatch | ((current: Profile) => ProfilePatch),
): Promise<Profile> {
  return db.transaction('rw', db.profile, async () => {
    const current = await getProfile();
    const patch = typeof change === 'function' ? change(current) : change;
    const next = profileSchema.parse({ ...current, ...patch });
    await db.profile.put(next);
    return next;
  });
}
