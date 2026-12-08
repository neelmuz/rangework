import { BackupError, formatPath, type BackupIssue } from './backupError';
import { TABLE_NAMES, TABLE_SCHEMAS, type BackupData, type TableName } from './schemas';

/**
 * Checks every row of the listed tables against its zod schema. Tables that are not listed
 * come back as empty lists. Throws one BackupError that names every bad section.
 */
export function validateTables(
  raw: Record<string, unknown>,
  tables: readonly TableName[],
  extraIssues: BackupIssue[] = [],
): BackupData {
  const issues = [...extraIssues];
  const data = Object.fromEntries(TABLE_NAMES.map((t) => [t, [] as unknown[]]));

  for (const name of tables) {
    const rows = raw[name];
    if (!Array.isArray(rows)) {
      issues.push({ section: name, path: '', message: 'expected a list of rows' });
      continue;
    }
    rows.forEach((row, i) => {
      const parsed = TABLE_SCHEMAS[name].safeParse(row);
      if (parsed.success) {
        data[name].push(parsed.data);
        return;
      }
      for (const issue of parsed.error.issues) {
        const path = formatPath(issue.path);
        issues.push({
          section: name,
          path: `[${i}]${path ? (path.startsWith('[') ? '' : '.') + path : ''}`,
          message: issue.message,
        });
      }
    });
  }

  if (issues.length) throw new BackupError(issues);
  return data as unknown as BackupData;
}
