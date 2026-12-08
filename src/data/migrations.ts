import { BackupError } from './backupError';
import { SCHEMA_VERSION } from './schemas';

/**
 * Brings an older backup up to the current schema. Schema version 1 is the first,
 * so there is nothing to change yet. Add one step per version bump here.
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
  return raw;
}
