import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { saveCheckIn } from '../../data/checkIns';
import { MEASUREMENTS, checkInOn, type MeasurementKey } from '../../domain/progress';
import { todayISO } from '../../domain/dates';
import { Button } from '../../ui/Button';
import { ChoiceChips } from '../../ui/Chips';
import { Field, Section } from '../../ui/Section';
import layout from '../../ui/layout.module.css';
import { BandFields } from '../profile/fields';
import { bandForRegion, currentWeek } from '../stretch/plan';
import { useStretchContext } from '../stretch/hooks';
import { STRETCH_REGIONS } from '../../data/seed';
import styles from './Progress.module.css';
import { Loading } from '../../ui/Loading';

type Unit = 'in' | 'cm';

/** Two steps: re-pick the band for each region, then add optional measurements. */
export function CheckInScreen() {
  const ctx = useStretchContext();
  const navigate = useNavigate();
  const [step, setStep] = useState<1 | 2>(1);
  const [bands, setBands] = useState<number[] | null>(null);
  const [unit, setUnit] = useState<Unit | null>(null);
  const [values, setValues] = useState<Partial<Record<MeasurementKey, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!ctx) return <Loading />;
  const today = todayISO();
  const week = currentWeek(ctx.meta, today);
  const current = STRETCH_REGIONS.map((r) => bandForRegion(ctx, r.index, week, today));
  const picked = bands ?? current;
  const last = checkInOn(ctx.checkIns, today);
  const chosenUnit: Unit =
    unit ?? last?.measurements.unit ?? (ctx.settings.units === 'lb' ? 'in' : 'cm');

  async function save() {
    setError(null);
    const measurements: {
      unit: Unit;
      sitReach?: number;
      fingertipFloor?: number;
      frontSplit?: number;
      sideSplit?: number;
    } = { unit: chosenUnit };
    for (const m of MEASUREMENTS) {
      const raw = (values[m.key] ?? '').trim();
      if (!raw) continue;
      const n = Number(raw);
      if (!Number.isFinite(n) || n < 0) {
        setError(`${m.label} must be a number of 0 or more.`);
        return;
      }
      measurements[m.key] = n;
    }
    setSaving(true);
    try {
      await saveCheckIn({ date: today, bands: picked, measurements });
      navigate('/progress?s=flexibility', { replace: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the check-in.');
      setSaving(false);
    }
  }

  return (
    <div className={layout.page}>
      <div>
        <Link to="/progress?s=flexibility" className={layout.back}>
          Back to progress
        </Link>
        <h1>Check-in</h1>
        <p className={layout.hint}>Step {step} of 2</p>
      </div>

      {step === 1 ? (
        <>
          <Section>
            <p>
              Pick the band that fits each region now. Your picks become the new starting
              point. Feedback up to this week stops counting.
            </p>
          </Section>
          <BandFields bands={picked} onChange={setBands} />
          <div className={layout.actions}>
            <Button full onClick={() => setStep(2)}>
              Next
            </Button>
          </div>
        </>
      ) : (
        <>
          <Section title="Measurements">
            <p className={layout.hint}>All optional. Leave a field empty to skip it.</p>
            <Field label="Unit">
              <ChoiceChips
                label="Length unit"
                value={chosenUnit}
                onChange={setUnit}
                options={[
                  { value: 'in', label: 'Inches' },
                  { value: 'cm', label: 'Centimeters' },
                ]}
              />
            </Field>
            {MEASUREMENTS.map((m) => (
              <Field key={m.key} label={m.label} hint={m.hint}>
                <input
                  className={styles.input}
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  aria-label={`${m.label} in ${chosenUnit}`}
                  value={values[m.key] ?? ''}
                  onChange={(e) => setValues({ ...values, [m.key]: e.target.value })}
                />
              </Field>
            ))}
          </Section>
          {error ? (
            <p role="alert" className={layout.hint}>
              {error}
            </p>
          ) : null}
          <div className={layout.actions}>
            <Button full disabled={saving} onClick={save}>
              Save check-in
            </Button>
            <Button full variant="secondary" onClick={() => setStep(1)}>
              Back
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
