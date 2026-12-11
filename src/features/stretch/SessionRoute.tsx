import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { recordSession } from '../../data/stretch';
import { todayISO } from '../../domain/dates';
import { buildSteps, type SessionRegion } from '../../domain/stretch/session';
import { formatClock } from '../../domain/stretch/timer';
import { Button } from '../../ui/Button';
import { Sheet } from '../../ui/Sheet';
import layout from '../../ui/layout.module.css';
import { FeedbackScreen } from './FeedbackScreen';
import { PoseGuide } from './PoseGuide';
import { buildPlan, stretchDetails, type StretchContext } from './plan';
import { chime, prepareAudio, vibrate } from './signals';
import { useDeadlineTimer } from './useDeadlineTimer';
import { useStretchContext } from './hooks';
import { useWakeLock } from './useWakeLock';
import styles from './SessionRoute.module.css';
import { Loading } from '../../ui/Loading';

function parseRegion(param: string | undefined): SessionRegion | null {
  if (param === 'quick' || param === 'paired') return param;
  if (param !== undefined && /^[0-6]$/.test(param)) return Number(param);
  return null;
}

/** /stretch/session/:region where region is 0 to 6, "quick" or "paired". */
export function SessionRoute() {
  const { region: param } = useParams();
  const ctx = useStretchContext();
  const region = parseRegion(param);
  if (region === null) return <Navigate to="/stretch" replace />;
  if (!ctx) return <Loading />;
  return <ActiveSession key={String(region)} ctx={ctx} region={region} />;
}

type Phase = 'running' | 'feedback' | 'done';

function ActiveSession({ ctx, region }: { ctx: StretchContext; region: SessionRegion }) {
  const navigate = useNavigate();
  const { settings } = ctx;

  // The plan and steps are fixed when the session starts. Later edits do not change them.
  const [session] = useState(() => {
    const today = todayISO();
    const plan = buildPlan(ctx, region, today);
    const steps = buildSteps({
      rows: plan.rows,
      warmupSec: plan.warmupSec,
      region,
      exercises: plan.exercises,
    });
    return { today, plan, steps, startedAt: Date.now() };
  });
  const { plan, steps, today } = session;

  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>('running');
  const [endOpen, setEndOpen] = useState(false);
  const [cuesOpen, setCuesOpen] = useState(false);
  const [problem, setProblem] = useState('');

  const last = steps.length - 1;
  const step = steps[index];
  // A paired session works like a quick one: no region, no rotation move, no feedback.
  const quick = region === 'quick' || region === 'paired';
  const paired = region === 'paired';

  // The timer needs an end handler and the handler needs the timer. A ref joins the two.
  const endHandler = useRef<() => void>(() => {});
  const timer = useDeadlineTimer(() => endHandler.current(), step?.secs ?? 0);
  useWakeLock(timer.running && phase === 'running');

  // A session is recorded once. A second tap on Finish, or the timer ending while the
  // session is being saved, must not write another row.
  const finishing = useRef(false);
  const [saving, setSaving] = useState(false);

  async function finish() {
    if (finishing.current) return;
    finishing.current = true;
    setSaving(true);
    timer.pause();
    setProblem('');
    try {
      await recordSession({
        date: today,
        region: typeof region === 'number' ? region : 0,
        quick,
        paired,
        rows: plan.rows,
        durationSec: (Date.now() - session.startedAt) / 1000,
      });
      setPhase(quick ? 'done' : 'feedback');
    } catch (e) {
      // Let the user try again.
      finishing.current = false;
      setSaving(false);
      setProblem(e instanceof Error ? e.message : 'Could not save the session.');
    }
  }

  function goTo(next: number, autoStart: boolean) {
    setIndex(next);
    timer.load(steps[next].secs, autoStart);
  }

  function onEnd() {
    if (finishing.current) return;
    if (settings.sound) chime();
    if (settings.vibration) vibrate();
    if (!settings.autoAdvance) return;
    if (index < last) goTo(index + 1, true);
    else void finish();
  }

  useEffect(() => {
    endHandler.current = onEnd;
  });

  if (steps.length === 0) {
    return (
      <div className={layout.page}>
        <h1>{plan.title}</h1>
        <p>
          This routine has no stretches. Add some in the editor, or use the suggested
          routine.
        </p>
        <Link to="/stretch" className={layout.back}>
          Back to stretch
        </Link>
      </div>
    );
  }

  if (phase === 'feedback' && !quick) {
    return (
      <FeedbackScreen
        ctx={ctx}
        region={region}
        regionTitle={plan.title}
        week={plan.week}
        today={today}
        onDone={() => navigate('/stretch')}
      />
    );
  }

  if (phase === 'done') {
    return (
      <div className={layout.page}>
        <h1>Session done</h1>
        <p>Quick full body is finished. It does not change your bands.</p>
        <Button onClick={() => navigate('/stretch')}>Back to stretch</Button>
      </div>
    );
  }

  const details = stretchDetails(step.exerciseId, ctx.custom);
  const sideText =
    step.kind === 'warmup'
      ? `Warm-up · ${step.side}`
      : `${step.side} · Round ${step.round} of ${step.rounds}`;
  const atStart = timer.remaining === step.secs && !timer.running;
  const finished = timer.remaining === 0;
  const mainLabel = timer.running
    ? 'Pause'
    : finished
      ? 'Repeat'
      : atStart
        ? 'Start'
        : 'Resume';

  function onMain() {
    if (timer.running) timer.pause();
    else if (finished) {
      prepareAudio();
      timer.load(step.secs, true);
    } else {
      prepareAudio();
      timer.start();
    }
  }

  return (
    <>
      <div className={styles.session}>
        <header className={styles.top}>
          <Button variant="secondary" onClick={() => setEndOpen(true)}>
            End session
          </Button>
          <span className={styles.count}>
            Step {index + 1} of {steps.length}
          </span>
        </header>

        <div
          className={styles.track}
          role="progressbar"
          aria-label="Session progress"
          aria-valuemin={0}
          aria-valuemax={steps.length}
          aria-valuenow={index}
        >
          <div
            className={styles.fill}
            style={{ width: `${(index / steps.length) * 100}%` }}
          />
        </div>

        <p className={styles.kind}>{step.kind === 'warmup' ? 'Warm-up' : plan.title}</p>
        <h1 className={styles.name}>{step.name}</h1>
        <p className={styles.side}>{sideText}</p>
        {/* A timer role does not announce each second. The status line below speaks when
            the step changes and when time is up. */}
        <div role="timer" className={`${styles.clock} num`} aria-label="Time left">
          {formatClock(timer.remaining)}
        </div>
        <p role="status" className={styles.srOnly}>
          {finished && !timer.running ? 'Time is up.' : `${step.name}. ${sideText}`}
        </p>

        {details ? (
          <PoseGuide id={details.pose} name={details.name} kind={details.kind} />
        ) : null}
        <Button variant="secondary" onClick={() => setCuesOpen(true)}>
          Cues and notes
        </Button>
        {problem ? (
          <p className={layout.error} role="alert">
            {problem}
          </p>
        ) : null}
      </div>

      <div className={styles.dock}>
        <Button
          variant="secondary"
          disabled={index === 0}
          onClick={() => goTo(index - 1, false)}
        >
          Back
        </Button>
        <Button className={styles.main} onClick={onMain}>
          {mainLabel}
        </Button>
        {index === last ? (
          <Button variant="secondary" disabled={saving} onClick={() => void finish()}>
            Finish
          </Button>
        ) : (
          <Button variant="secondary" onClick={() => goTo(index + 1, false)}>
            {timer.running ? 'Skip' : 'Next'}
          </Button>
        )}
      </div>

      <Sheet open={cuesOpen} title={step.name} onClose={() => setCuesOpen(false)}>
        {details ? (
          <>
            <ul className={layout.list}>
              {details.cues.map((cue) => (
                <li key={cue}>{cue}</li>
              ))}
            </ul>
            {details.feel ? <p>{`You should feel: ${details.feel}`}</p> : null}
            {details.easy ? <p>{`Easier: ${details.easy}`}</p> : null}
            {details.avoid ? <p>{`Avoid: ${details.avoid}`}</p> : null}
            {details.source ? (
              <p>
                <a href={details.source.url} target="_blank" rel="noopener noreferrer">
                  {details.source.label}
                </a>
              </p>
            ) : null}
          </>
        ) : (
          <p>No notes for this stretch.</p>
        )}
        <Button variant="secondary" onClick={() => setCuesOpen(false)}>
          Close
        </Button>
      </Sheet>

      <Sheet open={endOpen} title="End this session?" onClose={() => setEndOpen(false)}>
        <p>Your progress in this session is not saved.</p>
        <div className={layout.actions}>
          <Button variant="secondary" onClick={() => setEndOpen(false)}>
            Keep going
          </Button>
          <Button variant="danger" onClick={() => navigate('/stretch')}>
            End session
          </Button>
        </div>
      </Sheet>
    </>
  );
}
