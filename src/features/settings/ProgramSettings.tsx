import { useState } from 'react';
import {
  DEFAULT_PROGRAM,
  type FailureFrequency,
  type ProgramConfig,
} from '../../config/program';
import { db } from '../../data/db';
import { restartProgram } from '../../data/lift';
import { getSettings, saveSettings } from '../../data/repos';
import { todayISO } from '../../domain/dates';
import { Button } from '../../ui/Button';
import { ChoiceChips } from '../../ui/Chips';
import { Field, Section } from '../../ui/Section';
import { Sheet } from '../../ui/Sheet';
import { Stepper } from '../../ui/Stepper';
import { useSettings } from '../../ui/hooks';
import layout from '../../ui/layout.module.css';
import { SettingsPage } from './Page';
import { Loading } from '../../ui/Loading';

const FAILURE_OPTIONS: { value: FailureFrequency; label: string }[] = [
  { value: 'every_other', label: 'Every other week' },
  { value: 'every', label: 'Every week' },
  { value: 'off', label: 'Off' },
];

/** Edits the stored program from its latest value, so quick taps stack. */
async function patchProgram(change: (p: ProgramConfig) => void): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const program = structuredClone((await getSettings()).program);
    change(program);
    await saveSettings({ program });
  });
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function ProgramSettings() {
  const settings = useSettings();
  const [confirm, setConfirm] = useState(false);
  const [status, setStatus] = useState('');
  if (!settings) return <Loading />;
  const p = settings.program;

  async function restart() {
    setConfirm(false);
    try {
      await restartProgram(todayISO());
      setStatus('New cycle started. Today is week 1, phase 1.');
    } catch (e) {
      setStatus(e instanceof Error ? e.message : 'Could not start a new cycle.');
    }
  }

  const phaseSection = (n: 0 | 1 | 2) => (
    <Section title={`Phase ${n + 1}`} key={n}>
      {n < 2 ? (
        <Field label="Length">
          <Stepper
            label={`phase ${n + 1} length`}
            value={p.phases[n].weeks ?? 1}
            min={1}
            max={6}
            format={(v) => `${v} ${v === 1 ? 'week' : 'weeks'}`}
            onChange={(weeks) => patchProgram((x) => void (x.phases[n].weeks = weeks))}
          />
        </Field>
      ) : (
        <p className={layout.hint}>Phase 3 runs until you start a new cycle.</p>
      )}
      <Field label="Sets">
        <Stepper
          label={`phase ${n + 1} sets`}
          value={p.phases[n].sets}
          min={1}
          max={10}
          onChange={(sets) => patchProgram((x) => void (x.phases[n].sets = sets))}
        />
      </Field>
      <Field label="Reps per set">
        <Stepper
          label={`phase ${n + 1} reps`}
          value={p.phases[n].reps}
          min={1}
          max={30}
          onChange={(reps) => patchProgram((x) => void (x.phases[n].reps = reps))}
        />
      </Field>
    </Section>
  );

  return (
    <SettingsPage title="Program">
      {([0, 1, 2] as const).map(phaseSection)}

      <Section title="Each session">
        <Field label="Exercises per session">
          <ChoiceChips
            label="Exercises per session"
            value={p.exercisesPerSession}
            onChange={(exercisesPerSession) =>
              patchProgram((x) => void (x.exercisesPerSession = exercisesPerSession))
            }
            options={[
              { value: 3, label: '3' },
              { value: 4, label: '4' },
            ]}
          />
        </Field>
        <Field
          label="Final set to failure"
          hint="An extra last set on each exercise, taken to failure."
        >
          <ChoiceChips
            label="Final set to failure"
            value={p.failureFrequency}
            onChange={(failureFrequency) =>
              patchProgram((x) => void (x.failureFrequency = failureFrequency))
            }
            options={FAILURE_OPTIONS}
          />
        </Field>
      </Section>

      <Section title="Rest between sets">
        {(
          [
            ['early', 'Phases 1 and 2'],
            ['phase3Compound', 'Phase 3, compound lifts'],
            ['phase3Isolation', 'Phase 3, isolation lifts'],
            ['ladder', 'Bodyweight ladders'],
          ] as const
        ).map(([key, label]) => (
          <Field key={key} label={label}>
            <Stepper
              label={`${label} rest`}
              value={p.restSec[key]}
              min={0}
              max={600}
              step={15}
              format={(v) => `${v} s`}
              entry={{ unit: 's' }}
              onChange={(v) => patchProgram((x) => void (x.restSec[key] = v))}
            />
          </Field>
        ))}
      </Section>

      <Section title="Load jump between phases">
        <p className={layout.hint}>
          The first load of a new phase is the last working load times this number,
          rounded up.
        </p>
        {(
          [
            ['toPhase2', 'Into phase 2'],
            ['toPhase3', 'Into phase 3'],
          ] as const
        ).map(([key, label]) => (
          <Field key={key} label={label}>
            <Stepper
              label={`${label} jump`}
              value={p.phaseJump[key]}
              min={1}
              max={2}
              step={0.05}
              format={(v) => `x ${v.toFixed(2)}`}
              onChange={(v) => patchProgram((x) => void (x.phaseJump[key] = round2(v)))}
            />
          </Field>
        ))}
      </Section>

      <Section>
        <Button
          variant="secondary"
          onClick={async () => {
            await saveSettings({ program: structuredClone(DEFAULT_PROGRAM) });
            setStatus('Program numbers are back to the defaults.');
          }}
        >
          Reset program numbers to defaults
        </Button>
        <p className={layout.hint}>
          A new length applies to the current week too, so the phase can change at once.
        </p>
      </Section>

      <Section title="New cycle">
        <p className={layout.hint}>
          Starts again at week 1, phase 1. Each exercise keeps its current load as the new
          starting point. Your history and records stay.
        </p>
        <Button variant="secondary" onClick={() => setConfirm(true)}>
          Start a new cycle
        </Button>
        {status ? <p role="status">{status}</p> : null}
      </Section>

      <Sheet open={confirm} title="Start a new cycle?" onClose={() => setConfirm(false)}>
        <p>
          Today becomes week 1 of phase 1. Loads stay as they are. This changes the phase
          for every exercise. Export a backup first if you want a way back.
        </p>
        <div className={layout.actions}>
          <Button onClick={() => void restart()}>Start new cycle</Button>
          <Button variant="secondary" onClick={() => setConfirm(false)}>
            Cancel
          </Button>
        </div>
      </Sheet>
    </SettingsPage>
  );
}
