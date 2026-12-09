import { useId, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { saveCustomStretch, type CustomStretchInput } from '../../data/stretch';
import { Button } from '../../ui/Button';
import { ChoiceChips } from '../../ui/Chips';
import { Field, Section } from '../../ui/Section';
import { Stepper } from '../../ui/Stepper';
import layout from '../../ui/layout.module.css';
import { useStretchContext } from './hooks';
import { PoseGuide } from './PoseGuide';
import { POSE_OPTIONS } from './plan';
import { SIDE_CHOICES, sidesFor, type SideChoice } from './sides';
import styles from './CustomStretchForm.module.css';
import { Loading } from '../../ui/Loading';

/** The form for a custom stretch. Same fields and limits as the legacy app. */
export function CustomStretchForm() {
  const ctx = useStretchContext();
  if (!ctx) return <Loading />;
  return <Form defaultSecs={ctx.settings.defaultHoldSec} />;
}

function Form({ defaultSecs }: { defaultSecs: number }) {
  const navigate = useNavigate();
  const ids = {
    name: useId(),
    target: useId(),
    cues: useId(),
    feel: useId(),
    easy: useId(),
    avoid: useId(),
    pose: useId(),
  };

  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [kind, setKind] = useState<'Hold' | 'Dynamic'>('Hold');
  const [secs, setSecs] = useState(defaultSecs);
  const [side, setSide] = useState<SideChoice['key']>('lr');
  const [cues, setCues] = useState('');
  const [feel, setFeel] = useState('');
  const [easy, setEasy] = useState('');
  const [avoid, setAvoid] = useState('');
  const [pose, setPose] = useState('custom');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    const input: CustomStretchInput = {
      name,
      target,
      kind,
      secs,
      sides: sidesFor(side),
      cues: cues.split('\n'),
      feel,
      easy,
      avoid,
      pose,
    };
    try {
      const result = await saveCustomStretch(input);
      if (result.ok) navigate('/stretch/library');
      else setErrors(result.errors);
    } catch (e) {
      setErrors({
        form: e instanceof Error ? e.message : 'Could not save this stretch.',
      });
    } finally {
      setBusy(false);
    }
  }

  const fieldError = (field: string) =>
    errors[field] ? (
      <p className={layout.error} role="alert">
        {errors[field]}
      </p>
    ) : null;

  const previewName = name.trim() || 'Your stretch';

  return (
    <div className={layout.page}>
      <div>
        <Link to="/stretch/library" className={layout.back}>
          Back to library
        </Link>
        <h1>Add a custom stretch</h1>
      </div>

      <Section>
        <div className={styles.field}>
          <label htmlFor={ids.name} className={layout.fieldLabel}>
            Name
          </label>
          <input
            id={ids.name}
            type="text"
            value={name}
            maxLength={100}
            autoComplete="off"
            aria-invalid={Boolean(errors.name)}
            onChange={(e) => setName(e.target.value)}
          />
          {fieldError('name')}
        </div>

        <div className={styles.field}>
          <label htmlFor={ids.target} className={layout.fieldLabel}>
            Target area
          </label>
          <input
            id={ids.target}
            type="text"
            value={target}
            maxLength={100}
            autoComplete="off"
            onChange={(e) => setTarget(e.target.value)}
          />
          {fieldError('target')}
        </div>

        <Field label="Type" hint="A hold is still. Dynamic is a repeated movement.">
          <ChoiceChips
            label="Type"
            value={kind}
            onChange={setKind}
            options={[
              { value: 'Hold', label: 'Hold' },
              { value: 'Dynamic', label: 'Dynamic' },
            ]}
          />
          {fieldError('kind')}
        </Field>

        <Field label="Hold time">
          <Stepper
            label="hold time"
            value={secs}
            min={5}
            max={600}
            step={5}
            format={(v) => `${v} s`}
            onChange={setSecs}
          />
          {fieldError('secs')}
        </Field>

        <Field label="Sides">
          <ChoiceChips
            label="Sides"
            value={side}
            onChange={setSide}
            options={SIDE_CHOICES.map((c) => ({ value: c.key, label: c.label }))}
          />
          {fieldError('sides')}
        </Field>

        <div className={styles.field}>
          <label htmlFor={ids.cues} className={layout.fieldLabel}>
            Cues
          </label>
          <p className={layout.hint}>One cue per line. Up to 20.</p>
          <textarea
            id={ids.cues}
            rows={4}
            value={cues}
            aria-invalid={Boolean(errors.cues)}
            onChange={(e) => setCues(e.target.value)}
          />
          {fieldError('cues')}
        </div>

        <div className={styles.field}>
          <label htmlFor={ids.feel} className={layout.fieldLabel}>
            What you should feel
          </label>
          <textarea
            id={ids.feel}
            rows={2}
            value={feel}
            onChange={(e) => setFeel(e.target.value)}
          />
          {fieldError('feel')}
        </div>

        <div className={styles.field}>
          <label htmlFor={ids.easy} className={layout.fieldLabel}>
            Easier option
          </label>
          <textarea
            id={ids.easy}
            rows={2}
            value={easy}
            onChange={(e) => setEasy(e.target.value)}
          />
          {fieldError('easy')}
        </div>

        <div className={styles.field}>
          <label htmlFor={ids.avoid} className={layout.fieldLabel}>
            What to avoid
          </label>
          <textarea
            id={ids.avoid}
            rows={2}
            value={avoid}
            onChange={(e) => setAvoid(e.target.value)}
          />
          {fieldError('avoid')}
        </div>

        <div className={styles.field}>
          <label htmlFor={ids.pose} className={layout.fieldLabel}>
            Pose picture
          </label>
          <select id={ids.pose} value={pose} onChange={(e) => setPose(e.target.value)}>
            {POSE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          {fieldError('pose')}
          <PoseGuide id={pose} name={previewName} kind={kind} />
        </div>
      </Section>

      {errors.form ? (
        <p className={layout.error} role="alert">
          {errors.form}
        </p>
      ) : null}

      <div className={styles.footer}>
        <Link to="/stretch/library" className={layout.linkRow}>
          Cancel
        </Link>
        <Button disabled={busy} onClick={() => void save()}>
          Save stretch
        </Button>
      </div>
    </div>
  );
}
