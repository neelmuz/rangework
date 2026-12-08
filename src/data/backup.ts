import type { Table } from 'dexie';
import { db } from './db';
import { BackupError, formatPath, type BackupIssue } from './backupError';
import { fromKickRange, isKickRangeBackup } from './legacyImport';
import { migrateBackup } from './migrations';
import { getMeta, setMeta } from './repos';
import { requestPersistence } from './storage';
import {
  APP_ID,
  SCHEMA_VERSION,
  TABLE_NAMES,
  backupEnvelopeSchema,
  metaSchema,
  profileSchema,
  type Backup,
  type BackupData,
  type ParsedBackup,
  type TableName,
} from './schemas';
import { validateTables } from './validate';

export type ImportMode = 'replace' | 'merge';
/** Row counts for the tables the file carries. */
export type ImportPreview = Partial<Record<TableName, number>>;

const tableOf = (name: TableName) => db[name] as unknown as Table<unknown, unknown>;

/** Reads every table in one transaction, so the snapshot is consistent. */
export async function exportBackup(now: Date = new Date()): Promise<Backup> {
  const data = {} as Record<string, unknown[]>;
  await db.transaction('r', db.tables, async () => {
    for (const name of TABLE_NAMES) data[name] = await tableOf(name).toArray();
  });
  return {
    app: APP_ID,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    data: data as unknown as BackupData,
  };
}

/** Call after the file is saved. The backup reminder reads this date. */
export async function markBackedUp(now: Date = new Date()): Promise<void> {
  await setMeta({ lastBackupAt: now.toISOString() });
}

/** Validates a parsed JSON value. Accepts a Rangework backup or a Kick Range 1.2 file. */
export function parseBackup(raw: unknown): ParsedBackup {
  if (isKickRangeBackup(raw)) return fromKickRange(raw);

  const envelope = backupEnvelopeSchema.safeParse(raw);
  if (!envelope.success) {
    throw new BackupError(
      envelope.error.issues.map((i) => ({
        section: 'envelope',
        path: formatPath(i.path),
        message: i.message,
      })),
    );
  }
  const migrated = migrateBackup(envelope.data);

  // A Rangework file carries every table. A missing one would otherwise wipe data on replace.
  const structure: BackupIssue[] = [];
  for (const name of TABLE_NAMES) {
    if (!(name in migrated.data)) {
      structure.push({
        section: name,
        path: '',
        message: 'table is missing from the file',
      });
    }
  }
  for (const key of Object.keys(migrated.data)) {
    if (!(TABLE_NAMES as string[]).includes(key)) {
      structure.push({ section: key, path: '', message: 'unknown table' });
    }
  }
  const present = TABLE_NAMES.filter((n) => n in migrated.data);
  const data = validateTables(migrated.data, present, structure);

  return {
    app: APP_ID,
    schemaVersion: migrated.schemaVersion,
    exportedAt: envelope.data.exportedAt,
    data,
    present: [...TABLE_NAMES],
  };
}

/** Row counts per table, for the confirm screen before an import. */
export function previewImport(backup: Backup | ParsedBackup): ImportPreview {
  const present = 'present' in backup ? backup.present : TABLE_NAMES;
  return Object.fromEntries(
    present.map((t) => [t, backup.data[t].length]),
  ) as ImportPreview;
}

/**
 * Replace clears the tables the file carries, then writes its rows. Merge writes incoming rows
 * over rows with the same key and keeps everything else. Tables the file does not carry are
 * never touched. Rows are validated again, and the write runs in one transaction, so a failure
 * leaves the data unchanged.
 */
export async function applyImport(
  backup: Backup | ParsedBackup,
  mode: ImportMode,
): Promise<void> {
  const present = 'present' in backup ? backup.present : [...TABLE_NAMES];
  const patches = 'patches' in backup ? backup.patches : undefined;
  const data = validateTables(backup.data, present);

  await db.transaction('rw', db.tables, async () => {
    // Whether this browser has been asked to keep the data is a fact about this device,
    // not about the backup. Keep the local answer and ignore the file's.
    const askedHere = (await db.meta.get('app'))?.persistAskedAt;
    for (const name of present) {
      const table = tableOf(name);
      if (mode === 'replace') await table.clear();
      await table.bulkPut(data[name]);
    }
    if (present.includes('meta')) {
      const imported = await db.meta.get('app');
      if (imported) {
        const local = { ...imported };
        delete local.persistAskedAt;
        if (askedHere) local.persistAskedAt = askedHere;
        await db.meta.put(local);
      }
    }
    if (!patches) return;

    const meta = (await db.meta.get('app')) ?? {
      id: 'app' as const,
      schemaVersion: SCHEMA_VERSION,
    };
    const next = { ...meta };
    if (patches.stretchStartDate) next.stretchStartDate = patches.stretchStartDate;
    if (patches.bands) {
      const profile = await db.profile.get('me');
      if (profile)
        await db.profile.put(profileSchema.parse({ ...profile, bands: patches.bands }));
      else next.importedBands = patches.bands;
    }
    await db.meta.put(metaSchema.parse(next));
  });

  // A restored install has finished onboarding, so ask the browser to keep the data now.
  // This does nothing if this device was asked before.
  if ((await getMeta()).onboardedAt) await requestPersistence();
}
