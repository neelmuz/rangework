import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { placeSession, restDay, restoreDay, skipSession } from '../../data/weekPlan';
import type { CheckIn, LiftSession, StretchSession, WeekPlan } from '../../data/schemas';
import { STRETCH_REGIONS } from '../../data/seed';
import { addDays, weekStartOf } from '../../domain/dates';
import type { Track } from '../../domain/schedule/week';
import type { WeekStart } from '../../config/app';
import { Button } from '../../ui/Button';
import { Sheet } from '../../ui/Sheet';
import layout from '../../ui/layout.module.css';
import { FOCUS_LABELS } from '../lift/format';
import { dayDetail, longDate } from './dayDetail';
import styles from './DaySheet.module.css';

const NAME: Record<Track, string> = { lift: 'Lift', stretch: 'Stretch' };

const shortDay = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
  });

interface Props {
  date: string | null;
  today: string;
  weekStart: WeekStart;
  week: WeekPlan | undefined;
  liftSessions: readonly LiftSession[];
  stretchSessions: readonly StretchSession[];
  checkIns: readonly CheckIn[];
  tracks: { lift: boolean; stretch: boolean };
  onClose: () => void;
}

/** What is planned on a day, or what was done. Future and today days can be changed. */
export function DaySheet(props: Props) {
  const { date, today, tracks } = props;
  const navigate = useNavigate();
  const [moving, setMoving] = useState<Track | null>(null);
  const [error, setError] = useState('');
  if (!date) return null;
  const d = dayDetail({
    date,
    today,
    week: props.week,
    liftSessions: props.liftSessions,
    stretchSessions: props.stretchSessions,
    checkIns: props.checkIns,
    tracks,
  });
  const editable = d.kind !== 'past';
  const lastDay = addDays(weekStartOf(today, props.weekStart), 6);
  const targets: string[] = [];
  for (let x = today; x <= lastDay; x = addDays(x, 1)) if (x !== date) targets.push(x);

  async function run(action: () => Promise<unknown>) {
    setError('');
    try {
      await action();
      setMoving(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That did not work.');
    }
  }
  const close = () => {
    setMoving(null);
    setError('');
    props.onClose();
  };
  const free = (['lift', 'stretch'] as const).filter(
    (t) =>
      tracks[t] &&
      !d.planned.includes(t) &&
      !(t === 'lift' ? d.lift.length : d.stretch.length),
  );

  return (
    <Sheet open title={longDate(date)} onClose={close}>
      <div className={styles.body}>
        {d.lift.map((s) => (
          <p key={s.id} className={styles.row}>
            <span className={`${styles.mark} ${styles.markLift}`} aria-hidden="true" />
            <span>
              Lift done: {FOCUS_LABELS[s.focus]}, {s.exercises.length} exercises.{' '}
              <Link to={`/lift/summary/${s.id}`} onClick={close}>
                See summary
              </Link>
            </span>
          </p>
        ))}
        {d.stretch.map((s) => (
          <p key={s.id} className={styles.row}>
            <span className={`${styles.mark} ${styles.markStretch}`} aria-hidden="true" />
            <span>
              Stretch done:{' '}
              {s.quick ? 'Quick full body' : STRETCH_REGIONS[s.region].title},{' '}
              {Math.max(1, Math.round(s.durationSec / 60))} min.
            </span>
          </p>
        ))}
        {d.checkIns.map((c) => (
          <p key={c.id} className={styles.row}>
            <span>Flexibility check-in saved.</span>
          </p>
        ))}
        {d.planned.map((t) => (
          <p key={t} className={styles.row}>
            <span
              className={`${styles.mark} ${t === 'lift' ? styles.markLift : styles.markStretch} ${styles.planned}`}
              aria-hidden="true"
            />
            <span>{NAME[t]} planned.</span>
          </p>
        ))}
        {d.rest ? <p className={layout.hint}>Rest day.</p> : null}
        {d.empty && !d.rest ? (
          <p className={layout.hint}>
            {d.kind === 'past' ? 'Nothing logged.' : 'Nothing planned.'}
          </p>
        ) : null}

        {editable && d.kind === 'today'
          ? d.planned.map((t) => (
              <Button
                key={t}
                full
                onClick={() => {
                  close();
                  navigate(t === 'lift' ? '/lift' : '/stretch');
                }}
              >
                {t === 'lift' ? 'Start lift' : 'Start stretch'}
              </Button>
            ))
          : null}

        {editable && moving ? (
          <div role="group" aria-label={`Move ${NAME[moving]} to`}>
            <p className={layout.hint}>Move {NAME[moving].toLowerCase()} to:</p>
            <div className={styles.chips}>
              {targets.map((t) => (
                <button
                  key={t}
                  type="button"
                  className={styles.chip}
                  disabled={(props.week?.days ?? []).some(
                    (x) => x.date === t && x.track === moving,
                  )}
                  onClick={() => void run(() => placeSession(moving, t, today, date))}
                >
                  {shortDay(t)}
                </button>
              ))}
            </div>
            <Button variant="secondary" full onClick={() => setMoving(null)}>
              Cancel
            </Button>
          </div>
        ) : null}

        {editable && !moving ? (
          <div className={styles.actions}>
            {d.planned.map((t) => (
              <Button key={`m${t}`} variant="secondary" full onClick={() => setMoving(t)}>
                Move {NAME[t].toLowerCase()}
              </Button>
            ))}
            {d.planned.map((t) => (
              <Button
                key={`s${t}`}
                variant="secondary"
                full
                onClick={() => void run(() => skipSession(t, date, today))}
              >
                Skip {NAME[t].toLowerCase()} on this day
              </Button>
            ))}
            {free.map((t) => (
              <Button
                key={`a${t}`}
                variant="secondary"
                full
                onClick={() => void run(() => placeSession(t, date, today))}
              >
                Add {NAME[t].toLowerCase()}
              </Button>
            ))}
            {d.rest ? (
              <Button
                variant="secondary"
                full
                onClick={() => void run(() => restoreDay(date, today))}
              >
                Make it a training day
              </Button>
            ) : (
              <Button
                variant="secondary"
                full
                onClick={() => void run(() => restDay(date, today))}
              >
                Make it a rest day
              </Button>
            )}
          </div>
        ) : null}
        {error ? (
          <p role="alert" className={layout.hint}>
            {error}
          </p>
        ) : null}
        <Button variant="secondary" full onClick={close}>
          Close
        </Button>
      </div>
    </Sheet>
  );
}
