import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  addSet,
  adjustSet,
  FinishError,
  finishSession,
  getSessionSets,
  removeSet,
  saveNote,
  setEffort,
  setExerciseLevel,
  setExerciseLoad,
  toggleDone,
  WARMUP_REST_SECS,
} from '../../data/lift';
import { catalogOf, detailsOf, engineContext } from '../../data/liftContext';
import { LADDERS } from '../../data/seed';
import type { LiftSet, LiftSession } from '../../data/schemas';
import { exerciseIncrement, lightestLoad } from '../../domain/strength/increments';
import { Button } from '../../ui/Button';
import { ChoiceChips } from '../../ui/Chips';
import { Stepper } from '../../ui/Stepper';
import { formatWeight } from '../../domain/units';
import layout from '../../ui/layout.module.css';
import { chime, prepareAudio, vibrate } from '../stretch/signals';
import { useDeadlineTimer } from '../stretch/useDeadlineTimer';
import { useWakeLock } from '../stretch/useWakeLock';
import { BAND_NAMES, describePrescription, planToPrescription } from './format';
import { useLiftData } from './hooks';
import { RestDock } from './RestDock';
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
  const data = useLiftData();
  const sets = useLiveQuery(() => getSessionSets(id), [id]);
  if (!data || !sets) return <Loading />;
  const session = data.sessions.find((s) => s.id === id);
  if (!session) return <Navigate to="/lift" replace />;
  if (session.status === 'done') return <Navigate to={`/lift/summary/${id}`} replace />;
  return <Logger session={session} sets={sets} data={data} />;
}

function Logger({
  session,
  sets,
  data,
}: {
  session: LiftSession;
  sets: LiftSet[];
  data: NonNullable<ReturnType<typeof useLiftData>>;
}) {
  const navigate = useNavigate();
  const catalog = catalogOf(data.custom);
  const details = detailsOf(data.custom);
  const ctx = engineContext(data);
  const notes = new Map(data.states.map((r) => [r.exerciseId, r.notes]));
  const { settings } = data;

  const [rest, setRest] = useState<{ after: string } | null>(null);
  const endHandler = useRef<() => void>(() => {});
  const timer = useDeadlineTimer(() => endHandler.current(), 0);
  useWakeLock(true);
  const [problem, setProblem] = useState('');
  const [missing, setMissing] = useState<string[]>([]);
  const finishing = useRef(false);

  useEffect(() => {
    endHandler.current = () => {
      if (settings.sound) chime();
      if (settings.vibration) vibrate();
    };
  });

  function startRest(secs: number, after: string) {
    if (secs <= 0) return;
    setRest({ after });
    timer.load(secs, true);
  }

  async function finish() {
    if (finishing.current) return;
    finishing.current = true;
    setProblem('');
    setMissing([]);
    try {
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
        const lightest = lightestLoad(exercise, ctx);
        const ladder = exercise.ladder ? LADDERS[exercise.ladder] : undefined;
        const working = mine.filter((s) => s.kind === 'working');
        const anyDone = mine.some((s) => s.done && s.kind !== 'warmup');
        const firstWork = working[0];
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
                  value={(working.find((s) => !s.done) ?? firstWork)?.load ?? 0}
                  min={0}
                  max={2000}
                  step={increment}
                  format={(v) => formatWeight(v, plan.unit)}
                  entry={{ unit: plan.unit }}
                  onChange={(v) =>
                    void setExerciseLoad(
                      session.id,
                      entry.exerciseId,
                      v > 0 && v < lightest ? lightest : v,
                    )
                  }
                />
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
                  onAdjust={(d) => void adjustSet(s.id, d)}
                  onRemove={() => void removeSet(s.id)}
                  onToggleDone={() => {
                    // This tap is the user gesture the browser needs to allow the chime.
                    prepareAudio();
                    void toggleDone(s.id).then((saved) => {
                      if (!saved.done) return;
                      startRest(
                        s.kind === 'warmup' ? WARMUP_REST_SECS : plan.restSec,
                        `${details[entry.exerciseId]?.name ?? 'exercise'}, ${name.toLowerCase()}`,
                      );
                    });
                  }}
                />
              ))}
            </ol>
            <Button
              variant="secondary"
              onClick={() => void addSet(session.id, entry.exerciseId)}
            >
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

      {problem ? (
        <p className={layout.error} role="alert">
          {problem}
        </p>
      ) : null}

      <div className={styles.dock}>
        {rest ? (
          <RestDock
            remaining={timer.remaining}
            after={rest.after}
            onAddThirty={() => {
              prepareAudio();
              timer.load(timer.remaining + 30, true);
            }}
            onSkip={() => {
              timer.load(0, false);
              setRest(null);
            }}
          />
        ) : null}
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
