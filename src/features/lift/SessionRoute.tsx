import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  discardSession,
  FinishError,
  finishSession,
  loadSessionData,
  saveNote,
  setEffort,
  setExerciseLevel,
  swapSessionExercise,
  WARMUP_REST_SECS,
} from '../../data/lift';
import { SwapSheet } from './SwapSheet';
import { swapPool } from './plan';
import { catalogOf, detailsOf, engineContext } from '../../data/liftContext';
import { LADDERS } from '../../data/seed';
import type { LiftSet, LiftSession } from '../../data/schemas';
import { HowTo } from './HowTo';
import { LIFT_SCALED_NOTE, scaledLoad } from '../../domain/injury';
import { barWeight, exerciseIncrement } from '../../domain/strength/increments';
import { START_STEP } from '../../config/program';
import { Button } from '../../ui/Button';
import { Sheet } from '../../ui/Sheet';
import { ChoiceChips } from '../../ui/Chips';
import { Stepper } from '../../ui/Stepper';
import { formatWeight } from '../../domain/units';
import layout from '../../ui/layout.module.css';
import { prepareAudio } from '../stretch/signals';
import { useWakeLock } from '../stretch/useWakeLock';
import { BAND_NAMES, describePrescription, planToPrescription } from './format';
import { RestTimer, type RestHandle } from './RestTimer';
import { useSessionEdits } from './useSessionEdits';
import { saveSettings } from '../../data/repos';
import { Switch } from '../../ui/Switch';
import type { LiftData } from '../../data/liftContext';
import { SetRow } from './SetRow';
import styles from './SessionRoute.module.css';
import { Loading } from '../../ui/Loading';

const EFFORTS = [
  { value: 'easy', label: 'Easy' },
  { value: 'solid', label: 'Solid' },
  { value: 'hard', label: 'Hard' },
  { value: 'missed', label: 'Missed' },
] as const;

export function SessionRoute() {
  const { id = '' } = useParams();
  const view = useLiveQuery(() => loadSessionData(id), [id]);
  if (!view) return <Loading />;
  const { data, sets } = view;
  const session = data.sessions.find((s) => s.id === id);
  if (!session) return <Navigate to="/lift" replace />;
  if (session.status === 'done') return <Navigate to={`/lift/summary/${id}`} replace />;
  return <Logger session={session} sets={sets} data={data} />;
}

function Logger({
  session,
  sets: rawSets,
  data,
}: {
  session: LiftSession;
  sets: LiftSet[];
  data: LiftData;
}) {
  const navigate = useNavigate();
  const catalog = catalogOf(data.custom);
  const details = detailsOf(data.custom);
  const ctx = engineContext(data);
  const flaggedLifts = new Set(
    (data.injuries ?? []).filter((i) => i.kind === 'lift').map((i) => i.itemId),
  );
  const notes = new Map(data.states.map((r) => [r.exerciseId, r.notes]));
  const { settings } = data;

  const restRef = useRef<RestHandle>(null);
  const edits = useSessionEdits(session.id, rawSets);
  const sets = edits.sets;
  useWakeLock(true);
  const [problem, setProblem] = useState('');
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [missing, setMissing] = useState<string[]>([]);
  const [swapping, setSwapping] = useState<string | null>(null);
  const finishing = useRef(false);

  async function discard() {
    setConfirmDiscard(false);
    try {
      await edits.cancelAll();
      await discardSession(session.id);
      navigate('/lift', { replace: true });
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'Could not discard the session.');
    }
  }

  async function swap(toId: string) {
    const fromId = swapping;
    setSwapping(null);
    if (!fromId) return;
    setProblem('');
    try {
      if (!(await edits.flush())) {
        setProblem('A change could not be saved. Try the swap again.');
        return;
      }
      await swapSessionExercise(session.id, fromId, toId);
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'Could not swap the exercise.');
    }
  }

  const inSession = new Set(session.exercises.map((e) => e.exerciseId));
  const swapOptions = swapping
    ? swapPool(data, session.location, inSession).map((e) => ({
        id: e.id,
        name: details[e.id]?.name ?? e.id,
        kind: e.kind,
        muscles: details[e.id]?.primaryMuscles ?? [],
      }))
    : [];

  async function finish() {
    if (finishing.current) return;
    finishing.current = true;
    setProblem('');
    setMissing([]);
    try {
      if (!(await edits.flush())) {
        finishing.current = false;
        setProblem('A change could not be saved. Check your sets, then finish again.');
        return;
      }
      await finishSession(session.id);
      navigate(`/lift/summary/${session.id}`);
    } catch (e) {
      finishing.current = false;
      if (e instanceof FinishError) {
        setMissing(e.missing);
        setProblem('Rate how each exercise felt before you finish.');
      } else setProblem(e instanceof Error ? e.message : 'Could not finish the session.');
    }
  }

  return (
    <div className={`${layout.page} ${styles.session}`}>
      <div className={styles.top}>
        <h1 className={styles.title}>
          {session.focus[0].toUpperCase() + session.focus.slice(1)} at the{' '}
          {session.location}
        </h1>
        <Link to="/lift" className={layout.back}>
          Back to lift
        </Link>
      </div>

      <Switch
        label="Same weight for every set"
        checked={settings.sameLoadAllSets}
        onChange={(sameLoadAllSets) => void saveSettings({ sameLoadAllSets })}
      />

      {session.exercises.map((entry) => {
        const exercise = catalog.find((c) => c.id === entry.exerciseId);
        const plan = entry.plan;
        if (!exercise || !plan) return null;
        const mine = sets
          .filter((s) => s.exerciseId === entry.exerciseId)
          .sort((a, b) => a.order - b.order);
        const warmups = mine.filter((s) => s.kind === 'warmup').length;
        const text = describePrescription(
          planToPrescription(plan, entry.exerciseId, warmups),
        );
        const increment = exerciseIncrement(exercise, ctx);
        // The weight box moves in small steps, whatever the progression jump is.
        const boxStep = Math.min(increment, START_STEP[plan.unit]);
        const bar = exercise.equipment.includes('barbell')
          ? barWeight({ bar: ctx.bar, unit: plan.unit })
          : 0;
        const ladder = exercise.ladder ? LADDERS[exercise.ladder] : undefined;
        const working = mine.filter((s) => s.kind === 'working');
        const anyDone = mine.some((s) => s.done && s.kind !== 'warmup');
        const firstWork = working[0];
        const boxValue = (working.find((s) => !s.done) ?? firstWork)?.load ?? 0;
        let w = 0;
        let u = 0;
        const label = (s: LiftSet) => {
          if (s.kind === 'warmup') return `Warm-up ${++u}`;
          if (s.kind === 'failure') {
            return plan.failureMode === 'failure'
              ? 'To failure'
              : 'Max reps with good form';
          }
          return `Set ${++w}`;
        };
        const labeled = mine.map((s) => ({ s, name: label(s) }));
        const hold = plan.measure === 'hold';
        const shared = settings.sameLoadAllSets && plan.scheme === 'load';

        return (
          <section
            key={entry.exerciseId}
            className={styles.card}
            aria-label={details[entry.exerciseId]?.name}
          >
            <h2>{details[entry.exerciseId]?.name ?? entry.exerciseId}</h2>
            <p className={styles.plan}>{text.line}</p>
            {flaggedLifts.has(entry.exerciseId) ? (
              <p className={styles.meta}>
                {LIFT_SCALED_NOTE}
                {plan.load ? ` About ${scaledLoad(plan.load, increment)} ${plan.unit} is half.` : ''}
              </p>
            ) : null}
            <Button
              variant="secondary"
              aria-label={`Swap ${details[entry.exerciseId]?.name ?? entry.exerciseId}`}
              disabled={mine.some((s) => s.done)}
              onClick={() => setSwapping(entry.exerciseId)}
            >
              Swap
            </Button>
            {mine.some((s) => s.done) ? null : (
              <p className={styles.meta}>Machine taken? Swap for a similar exercise.</p>
            )}
            <HowTo id={entry.exerciseId} name={details[entry.exerciseId]?.name ?? entry.exerciseId} />
            {text.notes.map((n) => (
              <p key={n} className={styles.meta}>
                {n}
              </p>
            ))}

            {plan.scheme === 'load' &&
            (plan.needsStart || (shared && working.some((s) => !s.done))) ? (
              <div className={styles.field}>
                <span className={layout.fieldLabel}>
                  {plan.needsStart || !shared ? 'Starting load' : 'Weight for all sets'}
                </span>
                <Stepper
                  label={`${details[entry.exerciseId]?.name} ${plan.needsStart || !shared ? 'starting load' : 'weight for all sets'}`}
                  value={boxValue}
                  min={0}
                  max={2000}
                  step={boxStep}
                  format={(v) => formatWeight(v, plan.unit)}
                  entry={{ unit: plan.unit }}
                  onChange={(v) => edits.setLoadAll(entry.exerciseId, v)}
                />
                {boxValue > 0 && boxValue < bar ? (
                  <p className={layout.hint}>
                    {`This is less than the ${formatWeight(bar, plan.unit)} bar. Change the bar in Settings, Units and lift logging.`}
                  </p>
                ) : null}
                <p className={layout.hint}>
                  {plan.needsStart
                    ? 'Pick a load you judge easy for the first set.'
                    : 'Applies to every set not marked done.'}
                </p>
              </div>
            ) : null}

            {plan.scheme === 'band_level' ? (
              <ChoiceChips
                label={`${details[entry.exerciseId]?.name} band`}
                value={plan.bandLevel ?? -1}
                onChange={(v) =>
                  void setExerciseLevel(session.id, entry.exerciseId, { bandLevel: v })
                }
                options={BAND_NAMES.map((name, i) => ({ value: i, label: name }))}
              />
            ) : null}

            {plan.scheme === 'ladder' && ladder ? (
              <ChoiceChips
                label={`${details[entry.exerciseId]?.name} level`}
                value={plan.ladderLevel ?? -1}
                onChange={(v) =>
                  void setExerciseLevel(session.id, entry.exerciseId, { ladderLevel: v })
                }
                options={ladder.map((l) => ({ value: l.level, label: l.name }))}
              />
            ) : null}

            <ol
              className={styles.sets}
              aria-label={`${details[entry.exerciseId]?.name} sets`}
            >
              {labeled.map(({ s, name }) => (
                <SetRow
                  key={s.id}
                  set={s}
                  label={name}
                  // With one shared weight box, only warm-ups keep a weight box of their own.
                  showLoad={plan.scheme === 'load' && (!shared || s.kind === 'warmup')}
                  sharedLoad={shared && s.kind !== 'warmup'}
                  requiresLoad={plan.scheme === 'load'}
                  increment={increment}
                  hold={hold}
                  onAdjust={(d) => edits.adjust(s.id, d)}
                  onRemove={() => edits.remove(s.id)}
                  onToggleDone={() => {
                    // This tap is the user gesture the browser needs to allow the chime.
                    prepareAudio();
                    if (!edits.toggle(s.id)) return;
                    restRef.current?.start(
                      s.kind === 'warmup' ? WARMUP_REST_SECS : plan.restSec,
                      `${details[entry.exerciseId]?.name ?? 'exercise'}, ${name.toLowerCase()}`,
                    );
                  }}
                />
              ))}
            </ol>
            <Button variant="secondary" onClick={() => edits.add(entry.exerciseId)}>
              Add a set
            </Button>

            <NoteField
              key={entry.exerciseId + (notes.get(entry.exerciseId) ?? '')}
              label={`${details[entry.exerciseId]?.name} note`}
              initial={notes.get(entry.exerciseId) ?? ''}
              onSave={(t) => void saveNote(entry.exerciseId, t, plan.unit)}
            />

            <ChoiceChips
              label={`${details[entry.exerciseId]?.name} effort`}
              value={entry.effort ?? ('' as 'easy')}
              onChange={(v) => void setEffort(session.id, entry.exerciseId, v)}
              options={[...EFFORTS]}
            />
            {anyDone && !entry.effort ? (
              <p
                className={
                  missing.includes(entry.exerciseId) ? layout.error : layout.hint
                }
              >
                How did this feel? Rate it to finish.
              </p>
            ) : null}
          </section>
        );
      })}

      {problem || edits.problem ? (
        <p className={layout.error} role="alert">
          {problem || edits.problem}
        </p>
      ) : null}

      <Button variant="secondary" full onClick={() => setConfirmDiscard(true)}>
        Discard session
      </Button>
      {swapping ? (
        <SwapSheet
          open
          current={{
            id: swapping,
            name: details[swapping]?.name ?? swapping,
            muscles: details[swapping]?.primaryMuscles ?? [],
          }}
          pool={swapOptions}
          onPick={(id) => void swap(id)}
          onClose={() => setSwapping(null)}
        />
      ) : null}
      <Sheet
        open={confirmDiscard}
        title="Discard this session?"
        onClose={() => setConfirmDiscard(false)}
      >
        <p>The sets you logged in this session are deleted. This cannot be undone.</p>
        <div className={layout.actions}>
          <Button variant="danger" onClick={() => void discard()}>
            Discard session
          </Button>
          <Button variant="secondary" onClick={() => setConfirmDiscard(false)}>
            Keep it
          </Button>
        </div>
      </Sheet>

      <div className={styles.dock}>
        <RestTimer ref={restRef} sound={settings.sound} vibration={settings.vibration} />
        <Button full onClick={() => void finish()}>
          Finish session
        </Button>
      </div>
    </div>
  );
}

function NoteField({
  label,
  initial,
  onSave,
}: {
  label: string;
  initial: string;
  onSave: (text: string) => void;
}) {
  const [text, setText] = useState(initial);
  return (
    <label className={styles.field}>
      <span className={layout.fieldLabel}>Note</span>
      <textarea
        aria-label={label}
        rows={2}
        value={text}
        placeholder="Seat height, grip, how it felt"
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          if (text !== initial) onSave(text);
        }}
      />
    </label>
  );
}
