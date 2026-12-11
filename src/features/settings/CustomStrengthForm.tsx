import { useId, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db';
import { EQUIPMENT_KEYS, STRENGTH_EXERCISES } from '../../data/seed';
import { saveCustomStrength } from '../../data/strengthCustom';
import type { StrengthExercise } from '../../data/schemas';
import { INCREMENT_CLASSES } from '../../domain/units';
import { Button } from '../../ui/Button';
import { ChoiceChips, MultiChips } from '../../ui/Chips';
import { Field, Section } from '../../ui/Section';
import layout from '../../ui/layout.module.css';
import styles from './ExercisesSettings.module.css';
import { Loading } from '../../ui/Loading';

const pretty = (key: string) => {
  const s = key.replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
};

const MUSCLES = [...new Set(STRENGTH_EXERCISES.flatMap((e) => e.primaryMuscles))].sort();

const INCREMENT_LABELS: Record<(typeof INCREMENT_CLASSES)[number], string> = {
  lower_compound: 'Lower body compound',
  upper_compound: 'Upper body compound',
  isolation: 'Isolation',
};

/** Add or edit a custom strength exercise. The route id picks edit mode. */
export function CustomStrengthForm() {
  const { id } = useParams();
  const existing = useLiveQuery(
    async () => (id ? ((await db.strengthExercises.get(id)) ?? null) : undefined),
    [id],
  );
  // undefined: still loading (edit) or a new exercise. null: no such exercise.
  if (id && existing === undefined) return <Loading />;
  if (id && existing === null) {
    return (
      <div className={layout.page}>
        <Link to="/settings/exercises" className={layout.back}>
          Back to exercises
        </Link>
        <p>This exercise no longer exists.</p>
      </div>
    );
  }
  return <Form existing={existing ?? undefined} />;
}

function Form({ existing }: { existing?: StrengthExercise }) {
  const navigate = useNavigate();
  const nameId = useId();
  const cuesId = useId();
  const [name, setName] = useState(existing?.name ?? '');
  const [focus, setFocus] = useState<StrengthExercise['focus']>(
    existing?.focus ?? 'push',
  );
  const [kind, setKind] = useState<StrengthExercise['kind']>(
    existing?.kind ?? 'compound',
  );
  const [location, setLocation] = useState<StrengthExercise['location']>(
    existing?.location ?? 'both',
  );
  const [scheme, setScheme] = useState<'load' | 'reps'>(
    existing?.scheme === 'reps' ? 'reps' : 'load',
  );
  const [incrementClass, setIncrementClass] = useState<
    (typeof INCREMENT_CLASSES)[number]
  >((existing?.incrementClass as (typeof INCREMENT_CLASSES)[number]) ?? 'upper_compound');
  const [muscles, setMuscles] = useState<string[]>(existing?.primaryMuscles ?? []);
  const [equipment, setEquipment] = useState<string[]>(existing?.equipment ?? []);
  const [cues, setCues] = useState((existing?.cues ?? []).join('\n'));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      const result = await saveCustomStrength({
        id: existing?.id,
        name,
        focus,
        primaryMuscles: muscles,
        equipment,
        kind,
        incrementClass,
        location,
        scheme,
        cues: cues.split('\n'),
      });
      if (result.ok) navigate('/settings/exercises');
      else setErrors(result.errors);
    } catch (e) {
      setErrors({
        form: e instanceof Error ? e.message : 'Could not save this exercise.',
      });
    } finally {
      setBusy(false);
    }
  }

  const error = (field: string) =>
    errors[field] ? (
      <p className={layout.error} role="alert">
        {errors[field]}
      </p>
    ) : null;

  return (
    <div className={layout.page}>
      <div>
        <Link to="/settings/exercises" className={layout.back}>
          Back to exercises
        </Link>
        <h1>{existing ? 'Edit exercise' : 'Add a custom exercise'}</h1>
      </div>

      <Section>
        <div className={styles.field}>
          <label htmlFor={nameId} className={layout.fieldLabel}>
            Name
          </label>
          <input
            id={nameId}
            className={styles.search}
            type="text"
            value={name}
            maxLength={100}
            autoComplete="off"
            aria-invalid={Boolean(errors.name)}
            onChange={(e) => setName(e.target.value)}
          />
          {error('name')}
        </div>
        <Field label="Focus">
          <ChoiceChips
            label="Focus"
            value={focus}
            onChange={setFocus}
            options={[
              { value: 'push', label: 'Push' },
              { value: 'pull', label: 'Pull' },
              { value: 'legs', label: 'Legs' },
              { value: 'core', label: 'Core' },
            ]}
          />
        </Field>
        <Field label="Type">
          <ChoiceChips
            label="Type"
            value={kind}
            onChange={setKind}
            options={[
              { value: 'compound', label: 'Compound' },
              { value: 'isolation', label: 'Isolation' },
            ]}
          />
        </Field>
        <Field label="Where you do it">
          <ChoiceChips
            label="Where you do it"
            value={location}
            onChange={setLocation}
            options={[
              { value: 'both', label: 'Gym or home' },
              { value: 'gym', label: 'Gym only' },
              { value: 'home', label: 'Home only' },
            ]}
          />
        </Field>
        <Field label="Tracked by" hint="Load is weight lifted. Reps is bodyweight reps.">
          <ChoiceChips
            label="Tracked by"
            value={scheme}
            onChange={setScheme}
            options={[
              { value: 'load', label: 'Load' },
              { value: 'reps', label: 'Reps' },
            ]}
          />
        </Field>
        <Field
          label="Load jump size"
          hint="Sets how much the load grows. See Units and lift logging."
        >
          <ChoiceChips
            label="Load jump size"
            value={incrementClass}
            onChange={setIncrementClass}
            options={INCREMENT_CLASSES.map((c) => ({
              value: c,
              label: INCREMENT_LABELS[c],
            }))}
          />
        </Field>
      </Section>

      <Section title="Muscles">
        <MultiChips
          label="Muscles"
          values={muscles}
          onChange={setMuscles}
          options={MUSCLES.map((m) => ({ value: m, label: pretty(m) }))}
        />
        {error('primaryMuscles')}
      </Section>

      <Section title="Equipment">
        <MultiChips
          label="Equipment"
          values={equipment}
          onChange={setEquipment}
          options={EQUIPMENT_KEYS.map((k) => ({ value: k, label: pretty(k) }))}
        />
        {error('equipment')}
      </Section>

      <Section>
        <div className={styles.field}>
          <label htmlFor={cuesId} className={layout.fieldLabel}>
            Cues (optional, one per line)
          </label>
          <textarea
            id={cuesId}
            className={styles.search}
            rows={3}
            value={cues}
            onChange={(e) => setCues(e.target.value)}
          />
        </div>
      </Section>

      {error('form')}
      <div className={layout.actions}>
        <Button full disabled={busy} onClick={() => void save()}>
          Save exercise
        </Button>
      </div>
    </div>
  );
}
