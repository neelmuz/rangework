import type { Table } from 'dexie';
import { db } from './db';
import { BackupError, formatPath, type BackupIssue } from './backupError';
import { fromKickRange, isKickRangeBackup } from './legacyImport';
import { migrateBackup } from './migrations';
import { setMeta } from './repos';
import {
  APP_ID,
  SCHEMA_VERSION,
  TABLE_NAMES,
  TABLE_SCHEMAS,
  backupEnvelopeSchema,
  type Backup,
  type BackupData,
  type TableName,
} from './schemas';

export type ImportMode = 'replace' | 'merge';
export type ImportPreview = Record<TableName, number>;

const tableOf = (name: TableName) => db[name] as unknown as Table<unknown, unknown>;

/** Reads every table. Records the export time in meta so the reminder can use it. */
export async function exportBackup(now: Date = new Date()): Promise<Backup> {
  const exportedAt = now.toISOString();
  await setMeta({ lastBackupAt: exportedAt });
  const data = {} as Record<string, unknown[]>;
  for (const name of TABLE_NAMES) data[name] = await tableOf(name).toArray();
  return { app: APP_ID, schemaVersion: SCHEMA_VERSION, exportedAt, data: data as unknown as BackupData };
}

/** Validates a parsed JSON value. Accepts a Rangework backup or a Kick Range 1.2 file. */
export function parseBackup(raw: unknown): Backup {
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

  const issues: BackupIssue[] = [];
  const data = {} as Record<string, unknown[]>;
  for (const name of TABLE_NAMES) {
    const rows = migrated.data[name] ?? [];
    if (!Array.isArray(rows)) {
      issues.push({ section: name, path: '', message: 'expected a list of rows' });
      continue;
    }
    const parsed = rows.map((row, i) => {
      const r = TABLE_SCHEMAS[name].safeParse(row);
      if (!r.success) {
        for (const issue of r.error.issues) {
          issues.push({ section: name, path: `[${i}]${issue.path.length ? '.' : ''}${formatPath(issue.path)}`, message: issue.message });
        }
        return null;
      }
      return r.data;
    });
    data[name] = parsed.filter((r) => r !== null);
  }
  if (issues.length) throw new BackupError(issues);

  return {
    app: APP_ID,
    schemaVersion: migrated.schemaVersion,
    exportedAt: envelope.data.exportedAt,
    data: data as unknown as BackupData,
  };
}

/** Row counts per table, for the confirm screen before an import. */
export function previewImport(backup: Backup): ImportPreview {
  return Object.fromEntries(TABLE_NAMES.map((t) => [t, backup.data[t].length])) as ImportPreview;
}

/**
 * Replace clears every table first. Merge writes incoming rows over rows with the same key
 * and keeps everything else. Runs in one transaction, so a failure leaves the data unchanged.
 */
export async function applyImport(backup: Backup, mode: ImportMode): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    for (const name of TABLE_NAMES) {
      const table = tableOf(name);
      if (mode === 'replace') await table.clear();
      await table.bulkPut(backup.data[name]);
    }
  });
}
