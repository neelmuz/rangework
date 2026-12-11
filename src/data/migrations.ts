import { BackupError } from './backupError';
import { SCHEMA_VERSION } from './schemas';

/**
 * Brings an older backup up to the current schema. Add one step per version bump here.
 * Version 1 to 2 adds the injuries and liftSummaries tables, which an older file lacks.
 */
export function migrateBackup(raw: {
  schemaVersion: number;
  data: Record<string, unknown>;
}) {
  if (raw.schemaVersion > SCHEMA_VERSION) {
    throw new BackupError([
      {
        section: 'envelope',
        path: 'schemaVersion',
        message: `this backup is from a newer version of the app (schema ${raw.schemaVersion}, this app reads up to ${SCHEMA_VERSION})`,
      },
    ]);
  }
  if (raw.schemaVersion >= SCHEMA_VERSION) return raw;
  const data = { ...raw.data };
  if (raw.schemaVersion < 2) {
    data.injuries ??= [];
    data.liftSummaries ??= [];
  }
  return { schemaVersion: SCHEMA_VERSION, data };
}
