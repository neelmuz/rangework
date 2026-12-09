import { daysBetween, toISODate } from './dates';

export const CHECK_IN_WEEKS = 4;

export type Banner = 'update' | 'backup' | 'checkin';

/** True when the last backup is older than `days`. 0 turns the reminder off. */
export function backupDue(
  lastBackupAt: string | undefined,
  days: number,
  today: string,
  startedOn?: string,
): boolean {
  if (days <= 0) return false;
  const since = lastBackupAt ? toISODate(new Date(lastBackupAt)) : startedOn;
  // With no backup and no start date there is nothing to measure from.
  if (!since) return false;
  return daysBetween(since, today) >= days;
}

/** True when the last check-in (or the program start, if none) is `weeks` or more ago. */
export function checkInDue(
  lastCheckIn: string | undefined,
  startedOn: string | undefined,
  today: string,
  weeks: number = CHECK_IN_WEEKS,
): boolean {
  const since = lastCheckIn ?? startedOn;
  if (!since) return false;
  return daysBetween(since, today) >= weeks * 7;
}

/** One banner at most. Update first, then backup, then check-in. */
export function pickBanner(flags: {
  updateReady: boolean;
  backupDue: boolean;
  checkInDue: boolean;
}): Banner | null {
  if (flags.updateReady) return 'update';
  if (flags.backupDue) return 'backup';
  if (flags.checkInDue) return 'checkin';
  return null;
}
