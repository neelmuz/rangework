import { useState } from 'react';
import { completeOnboarding } from '../../data/onboarding';
import {
  defaultDraft,
  type Equipment,
  type OnboardingDraft,
} from '../../domain/onboarding';
import { Button } from '../../ui/Button';
import { Section } from '../../ui/Section';
import { STEPS } from './steps';
import styles from './onboarding.module.css';

/** Eight skippable steps. Nothing is saved until the last one. */
export function OnboardingFlow({ importedBands }: { importedBands?: number[] }) {
  const [draft, setDraft] = useState<OnboardingDraft>(() => ({
    ...defaultDraft(),
    ...(importedBands ? { bands: importedBands } : {}),
  }));
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // A track that is off drops its own steps.
  const steps = STEPS.filter((s) => !s.track || draft.tracks[s.track]);
  const step = steps[index];
  const last = index === steps.length - 1;
  const update = (patch: Partial<OnboardingDraft>) =>
    setDraft((d) => ({ ...d, ...patch }));
  const updateEquipment = (change: (eq: Equipment) => Equipment) =>
    setDraft((d) => ({ ...d, equipment: change(d.equipment) }));
  const updateTags = (change: (current: string[]) => string[]) =>
    setDraft((d) => ({ ...d, goalTags: change(d.goalTags) }));

  async function finish() {
    setBusy(true);
    setError('');
    try {
      await completeOnboarding(draft);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save your answers.');
      setBusy(false);
    }
  }

  return (
    <div className={styles.flow}>
      <main className={styles.body}>
        <p className={styles.count} aria-live="polite">
          Step {index + 1} of {steps.length}
        </p>
        <h1>{step.title}</h1>
        {step.intro ? <p>{step.intro}</p> : null}
        <Section>{step.render({ draft, update, updateEquipment, updateTags })}</Section>
        {error ? (
          <p className={styles.error} role="alert">
            {error}
          </p>
        ) : null}
      </main>

      <div className={styles.footer}>
        <Button
          variant="secondary"
          disabled={index === 0 || busy}
          onClick={() => setIndex(index - 1)}
        >
          Back
        </Button>
        {last ? (
          <Button disabled={busy} onClick={finish}>
            Finish
          </Button>
        ) : (
          <>
            <Button variant="secondary" onClick={() => setIndex(index + 1)}>
              Skip
            </Button>
            <Button onClick={() => setIndex(index + 1)}>Next</Button>
          </>
        )}
      </div>
    </div>
  );
}
