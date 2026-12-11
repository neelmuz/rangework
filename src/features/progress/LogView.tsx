import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { db } from '../../data/db';
import { deleteStretchSession } from '../../data/stretch';
import { detailsOf } from '../../data/liftContext';
import { STRETCH_REGIONS } from '../../data/seed';
import type { LiftSession, StretchSession } from '../../data/schemas';
import { Button } from '../../ui/Button';
import { Loading } from '../../ui/Loading';
import { Sheet } from '../../ui/Sheet';
import layout from '../../ui/layout.module.css';
import { FOCUS_LABELS } from '../lift/format';
import styles from './Progress.module.css';

const PAGE = 30;

type Entry =
  | { kind: 'lift'; date: string; at: string; session: LiftSession }
  | { kind: 'stretch'; date: string; at: string; session: StretchSession };

/** Reads only the two session tables, so the log opens fast however much else is stored. */
function useLog() {
  return useLiveQuery(async () => {
    const [lift, stretch, custom] = await Promise.all([
      db.liftSessions.where('status').equals('done').toArray(),
      db.stretchSessions.toArray(),
      db.strengthExercises.toArray(),
    ]);
    const entries: Entry[] = [
      ...lift.map((session): Entry => ({
        kind: 'lift',
        date: session.date,
        at: session.startedAt,
        session,
      })),
      ...stretch.map((session): Entry => ({
        kind: 'stretch',
        date: session.date,
        at: session.id,
        session,
      })),
    ];
    // Newest day first. Within a day, lift before stretch, then the later one first.
    const rank = (e: Entry) => (e.kind === 'lift' ? 0 : 1);
    entries.sort(
      (x, y) =>
        (x.date < y.date ? 1 : x.date > y.date ? -1 : 0) ||
        rank(x) - rank(y) ||
        (x.at < y.at ? 1 : x.at > y.at ? -1 : 0),
    );
    return { entries, names: detailsOf(custom) };
  }, []);
}

function monthOf(date: string): string {
  const [y, m] = date.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });
}

function dayOf(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

/** Every finished lift and stretch session, newest first, by month. */
export function LogView() {
  const log = useLog();
  const [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState<StretchSession | null>(null);
  const [problem, setProblem] = useState('');
  if (!log) return <Loading />;
  const { entries, names } = log;
  if (entries.length === 0) {
    return (
      <p>No sessions logged yet. Finished lift and stretch sessions show up here.</p>
    );
  }
  const visible = entries.slice(0, shown);

  async function remove(id: string) {
    setOpen(null);
    try {
      await deleteStretchSession(id);
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'Could not delete the session.');
    }
  }

  const rows = visible.map((e, i) => ({
    e,
    heading: monthOf(e.date),
    newMonth: i === 0 || monthOf(visible[i - 1].date) !== monthOf(e.date),
  }));
  return (
    <div className={layout.page}>
      {rows.map(({ e, heading, newMonth }) => {
        return (
          <div key={`${e.kind}-${e.session.id}`} className={layout.page}>
            {newMonth ? <h2 className={styles.monthHeading}>{heading}</h2> : null}
            {e.kind === 'lift' ? (
              <Link
                to={`/lift/summary/${e.session.id}?from=log`}
                className={layout.linkRow}
              >
                <span>
                  {`${dayOf(e.date)}. Lift: ${FOCUS_LABELS[e.session.focus]} at the ${e.session.location}`}
                  <span className={layout.hint}>
                    {' '}
                    {e.session.exercises
                      .map((x) => names[x.exerciseId]?.name ?? x.exerciseId)
                      .join(', ')}
                  </span>
                </span>
              </Link>
            ) : (
              <button
                type="button"
                className={`${layout.linkRow} ${styles.logButton}`}
                onClick={() => setOpen(e.session)}
              >
                <span>
                  {`${dayOf(e.date)}. Stretch: ${e.session.quick ? 'Quick full body' : STRETCH_REGIONS[e.session.region].title}, ${Math.max(1, Math.round(e.session.durationSec / 60))} min`}
                </span>
              </button>
            )}
          </div>
        );
      })}
      {entries.length > shown ? (
        <Button variant="secondary" full onClick={() => setShown(shown + PAGE)}>
          Show more
        </Button>
      ) : null}
      {problem ? (
        <p className={layout.error} role="alert">
          {problem}
        </p>
      ) : null}
      <Sheet
        open={open !== null}
        title={open ? `Stretch on ${dayOf(open.date)}` : 'Stretch'}
        onClose={() => setOpen(null)}
      >
        {open ? (
          <>
            <p>
              {open.quick ? 'Quick full body' : STRETCH_REGIONS[open.region].title},{' '}
              {Math.max(1, Math.round(open.durationSec / 60))} min.
            </p>
            <p>Deleting removes it from your log and the week dots. Band levels stay.</p>
            <div className={layout.actions}>
              <Button variant="danger" onClick={() => void remove(open.id)}>
                Delete session
              </Button>
              <Button variant="secondary" onClick={() => setOpen(null)}>
                Keep it
              </Button>
            </div>
          </>
        ) : null}
      </Sheet>
    </div>
  );
}
