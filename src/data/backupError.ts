export interface BackupIssue {
  /** Table or top-level part of the file, for example "liftSets" or "envelope". */
  section: string;
  path: string;
  message: string;
}

export class BackupError extends Error {
  readonly issues: BackupIssue[];

  constructor(issues: BackupIssue[]) {
    const first = issues[0];
    const more = issues.length > 1 ? ` (${issues.length - 1} more problems)` : '';
    super(
      `Backup problem in ${first.section}: ${first.path ? first.path + ': ' : ''}${first.message}${more}`,
    );
    this.name = 'BackupError';
    this.issues = issues;
  }

  get sections(): string[] {
    return [...new Set(this.issues.map((i) => i.section))];
  }
}

/** Turns a zod issue path into text like `[3].reps`. */
export function formatPath(path: ReadonlyArray<PropertyKey>): string {
  return path
    .map((p, i) =>
      typeof p === 'number' ? `[${p}]` : i === 0 ? String(p) : `.${String(p)}`,
    )
    .join('');
}
