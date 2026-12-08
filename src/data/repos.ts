import type { z } from 'zod';
import type { Table } from 'dexie';
import { DEFAULT_SETTINGS } from '../config/app';
import { db } from './db';
import {
  SCHEMA_VERSION,
  TABLE_SCHEMAS,
  metaSchema,
  settingsSchema,
  type Meta,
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
};

export async function getSettings(): Promise<SettingsRow> {
  const row = await db.settings.get('app');
  return settingsSchema.parse(row ?? { id: 'app', ...DEFAULT_SETTINGS });
}

export async function saveSettings(patch: Partial<Omit<SettingsRow, 'id'>>): Promise<SettingsRow> {
  const next = settingsSchema.parse({ ...(await getSettings()), ...patch });
  await db.settings.put(next);
  return next;
}

export async function getMeta(): Promise<Meta> {
  const row = await db.meta.get('app');
  return metaSchema.parse(row ?? { id: 'app', schemaVersion: SCHEMA_VERSION });
}

export async function setMeta(patch: Partial<Omit<Meta, 'id'>>): Promise<Meta> {
  const next = metaSchema.parse({ ...(await getMeta()), ...patch });
  await db.meta.put(next);
  return next;
}
