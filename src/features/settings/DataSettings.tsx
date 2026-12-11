import { useId, useState, type ChangeEvent } from 'react';
import {
  applyImport,
  parseBackup,
  previewImport,
  type ImportMode,
} from '../../data/backup';
import { BackupError } from '../../data/backupError';
import { exportBackupFile, exportLiftCsvFile, readFileText } from '../../data/files';
import { saveSettings } from '../../data/repos';
import { resetApp } from '../../data/reset';
import { TABLE_NAMES, type ParsedBackup } from '../../data/schemas';
import { Button } from '../../ui/Button';
import { Section } from '../../ui/Section';
import { DemoData } from './DemoData';
import { Sheet } from '../../ui/Sheet';
import { useMeta, useSettings } from '../../ui/hooks';
import { ReminderFields } from '../profile/fields';
import { SettingsPage } from './Page';
import layout from '../../ui/layout.module.css';
import { Loading } from '../../ui/Loading';

const TABLE_LABELS: Record<string, string> = {
  profile: 'profile',
  settings: 'settings',
  meta: 'app details',
  stretchExercises: 'custom stretches',
  stretchRoutines: 'stretch routines',
  stretchSessions: 'stretch sessions',
  stretchFeedback: 'stretch ratings',
  strengthExercises: 'custom lifts',
  exerciseState: 'lift progress',
  liftSessions: 'lift sessions',
  liftSets: 'logged sets',
  weekPlans: 'week plans',
  checkIns: 'check-ins',
  injuries: 'injury flags',
  liftSummaries: 'older lift summaries',
};

const RESET_WORD = 'reset';

function describeError(e: unknown): string[] {
  if (e instanceof BackupError) {
    const lines = e.issues
      .slice(0, 8)
      .map((i) => `${i.section}${i.path ? ' ' + i.path : ''}: ${i.message}`);
    if (e.issues.length > 8) lines.push(`${e.issues.length - 8} more problems.`);
    return lines;
  }
  return [e instanceof Error ? e.message : 'Could not read this file.'];
}

export function DataSettings() {
  const settings = useSettings();
  const meta = useMeta();
  const fileId = useId();
  const resetId = useId();

  const [status, setStatus] = useState('');
  const [problems, setProblems] = useState<string[]>([]);
  const [pending, setPending] = useState<ParsedBackup | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<string>) {
    setStatus('');
    setProblems([]);
    setBusy(true);
    try {
      setStatus(await action());
    } catch (e) {
      setProblems(describeError(e));
    } finally {
      setBusy(false);
    }
  }

  async function onPickFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setStatus('');
    setProblems([]);
    try {
      let raw: unknown;
      try {
        raw = JSON.parse(await readFileText(file));
      } catch {
        throw new Error('This file is not valid JSON.');
      }
      setPending(parseBackup(raw));
    } catch (err) {
      setProblems(describeError(err));
    }
  }

  async function confirmImport(mode: ImportMode) {
    if (!pending) return;
    const backup = pending;
    setPending(null);
    await run(async () => {
      await applyImport(backup, mode);
      const rows = Object.values(previewImport(backup)).reduce((a, b) => a + b, 0);
      return `Imported ${rows} rows (${mode}).`;
    });
  }

  const isLegacy = pending ? pending.present.length !== TABLE_NAMES.length : false;
  const preview = pending
    ? Object.entries(previewImport(pending)).filter(([, n]) => n > 0)
    : [];

  if (!settings || !meta) return <Loading />;

  return (
    <SettingsPage title="Data and backup">
      <Section title="Backup">
        <p className={layout.hint}>
          {meta.lastBackupAt
            ? `Last backup: ${meta.lastBackupAt.slice(0, 10)}.`
            : 'No backup yet.'}{' '}
          Your data stays on this device. Save a backup file before you uninstall or clear
          browser data.
        </p>
        <Button
          disabled={busy}
          onClick={() => run(async () => `Saved ${await exportBackupFile()}.`)}
        >
          Export backup
        </Button>
        <ReminderFields
          value={settings.backupReminderDays}
          onChange={(backupReminderDays) => saveSettings({ backupReminderDays })}
        />
      </Section>

      <Section title="Import">
        <p className={layout.hint}>
          Choose an NMJAMSFit backup or a Kick Range 1.2 backup. You see what is inside
          before anything changes.
        </p>
        <label htmlFor={fileId} className={layout.fieldLabel}>
          Backup file
        </label>
        <input
          id={fileId}
          className={layout.fileInput}
          type="file"
          accept=".json,application/json"
          onChange={onPickFile}
        />
      </Section>

      <Section title="Lift log">
        <Button
          variant="secondary"
          disabled={busy}
          onClick={() => run(async () => `Saved ${await exportLiftCsvFile()}.`)}
        >
          Export lift log as CSV
        </Button>
      </Section>

      {status ? (
        <p className={layout.status} role="status">
          {status}
        </p>
      ) : null}
      {problems.length > 0 ? (
        <div className={layout.error} role="alert">
          <p>Could not finish.</p>
          <ul>
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <DemoData />

      <Section title="Reset">
        <p className={layout.hint}>
          Deletes everything on this device. Export a backup first.
        </p>
        <Button variant="danger" onClick={() => setResetOpen(true)}>
          Reset app
        </Button>
      </Section>

      <Sheet
        open={pending !== null}
        title="Import this backup?"
        onClose={() => setPending(null)}
      >
        <p>
          {isLegacy
            ? 'This is a Kick Range 1.2 backup. Only stretch routines, custom stretches and ratings are imported. Your lift log and profile stay as they are.'
            : 'This is an NMJAMSFit backup.'}
        </p>
        <ul className={layout.list}>
          {preview.length === 0 ? <li>The file has no rows.</li> : null}
          {preview.map(([table, n]) => (
            <li key={table}>
              {n} {TABLE_LABELS[table] ?? table}
            </li>
          ))}
        </ul>
        <p className={layout.hint}>
          Replace deletes the matching data on this device first. Merge keeps what is here
          and lets the file win when both have the same item.
        </p>
        <div className={layout.actions}>
          <Button onClick={() => confirmImport('merge')}>Merge</Button>
          <Button variant="danger" onClick={() => confirmImport('replace')}>
            Replace
          </Button>
          <Button variant="secondary" onClick={() => setPending(null)}>
            Cancel
          </Button>
        </div>
      </Sheet>

      <Sheet
        open={resetOpen}
        title="Reset the app?"
        onClose={() => {
          setResetOpen(false);
          setTyped('');
        }}
      >
        <p>
          This deletes your profile, settings, stretch history and lift log. It cannot be
          undone.
        </p>
        <label htmlFor={resetId} className={layout.fieldLabel}>
          Type {RESET_WORD} to confirm
        </label>
        <input
          id={resetId}
          data-autofocus
          type="text"
          value={typed}
          autoComplete="off"
          autoCapitalize="none"
          onChange={(e) => setTyped(e.target.value)}
        />
        <div className={layout.actions}>
          <Button
            variant="danger"
            disabled={typed.trim().toLowerCase() !== RESET_WORD}
            onClick={() => {
              setResetOpen(false);
              setTyped('');
              // run() shows the problem if the reset fails.
              void run(async () => {
                await resetApp();
                return 'The app was reset.';
              });
            }}
          >
            Delete everything
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setResetOpen(false);
              setTyped('');
            }}
          >
            Cancel
          </Button>
        </div>
      </Sheet>
    </SettingsPage>
  );
}
