import { exportBackup, markBackedUp } from './backup';
import { liftSetsToCsv } from './csv';
import { allStrengthExercises } from './seed';
import { loadAllSets } from './compact';
import { db } from './db';

// Browser-only file helpers. Nothing here uses the network.

export function downloadText(filename: string, text: string, mime: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Revoke after the browser has started the download.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function readFileText(file: File): Promise<string> {
  return file.text();
}

function stamp(now: Date): string {
  return now.toISOString().slice(0, 10);
}

/** Saves the backup file, then records the date so the reminder resets. */
export async function exportBackupFile(now: Date = new Date()): Promise<string> {
  const backup = await exportBackup(now);
  const name = `rangework-backup-${stamp(now)}.json`;
  downloadText(name, JSON.stringify(backup, null, 2), 'application/json');
  await markBackedUp(now);
  return name;
}

export async function exportLiftCsvFile(now: Date = new Date()): Promise<string> {
  const [sessions, sets, exercises] = await Promise.all([
    db.liftSessions.toArray(),
    loadAllSets(),
    allStrengthExercises(),
  ]);
  const names = Object.fromEntries(exercises.map((e) => [e.id, e.name]));
  const name = `rangework-lift-log-${stamp(now)}.csv`;
  downloadText(name, liftSetsToCsv(sessions, sets, names), 'text/csv');
  return name;
}
