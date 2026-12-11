import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import {
  Link,
  Navigate,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router-dom';
import { deleteLiftSession, loadSummary } from '../../data/lift';
import { Button } from '../../ui/Button';
import { Sheet } from '../../ui/Sheet';
import { catalogOf, detailsOf } from '../../data/liftContext';
import { LADDERS } from '../../data/seed';
import type { PR } from '../../domain/strength/e1rm';
import { fromKg, formatWeight } from '../../domain/units';
import { Section } from '../../ui/Section';
import layout from '../../ui/layout.module.css';
import { describePrescription } from './format';
import { useLiftData } from './hooks';
import { Loading } from '../../ui/Loading';

function duration(sec: number): string {
  const m = Math.max(1, Math.round(sec / 60));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`;
}

function prText(pr: PR, unit: 'kg' | 'lb'): string {
  const kg = (v: number) => formatWeight(Math.round(fromKg(v, unit) * 10) / 10, unit);
  switch (pr.type) {
    case 'heaviest':
      return `Heaviest set: ${kg(pr.value)}`;
    case 'e1rm':
      return `Estimated 1 rep max: ${kg(pr.value)}`;
    case 'reps_at_load':
      return `${pr.value} reps at ${kg(pr.loadKg ?? 0)}`;
    case 'ladder_level':
      return `New level: ${pr.value}`;
    default:
      return `${pr.value} reps at level ${pr.level ?? ''}`.trim();
  }
}

export function SummaryRoute() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [confirm, setConfirm] = useState(false);
  const [problem, setProblem] = useState('');
  const [deleted, setDeleted] = useState(false);
  const data = useLiftData();
  const summary = useLiveQuery(async () => (await loadSummary(id)) ?? null, [id]);
  if (deleted) return null;
  if (!data || summary === undefined) return <Loading />;
  if (summary === null || summary.session.status !== 'done') {
    return <Navigate to="/lift" replace />;
  }
  const unit = data.settings.units;
  const names = detailsOf(data.custom);
  const fromLog = params.get('from') === 'log';
  const back = fromLog ? '/progress?s=log' : '/lift';
  const mayRestore = summary.session.stateBefore !== undefined;

  async function remove() {
    setConfirm(false);
    // Once the session is gone the page would redirect to the lift tab. Say we are leaving.
    setDeleted(true);
    try {
      await deleteLiftSession(id);
      navigate(back, { replace: true });
    } catch (e) {
      setDeleted(false);
      setProblem(e instanceof Error ? e.message : 'Could not delete the session.');
    }
  }

  return (
    <div className={layout.page}>
      <h1>Session done</h1>
      <p>{`${summary.session.date}, ${summary.session.focus} at the ${summary.session.location}`}</p>
      <Section title="Totals">
        <ul className={layout.list} aria-label="Totals">
          <li>{`Time: ${duration(summary.durationSec)}`}</li>
          <li>{`Work sets: ${summary.workSets}`}</li>
          <li>{`Volume: ${formatWeight(Math.round(fromKg(summary.volumeKg, unit)), unit)}`}</li>
        </ul>
      </Section>
      <Section title="Records">
        {summary.prs.length === 0 ? (
          <p>No new records this time.</p>
        ) : (
          <ul className={layout.list} aria-label="Records">
            {summary.prs.map((pr, i) => (
              <li
                key={i}
              >{`${names[pr.exerciseId]?.name ?? pr.exerciseId}. ${prText(pr, unit)}`}</li>
            ))}
          </ul>
        )}
      </Section>
      <Section title="Next time">
        {summary.next.length === 0 ? (
          <p>Nothing to plan yet.</p>
        ) : (
          <ul className={layout.list} aria-label="Next time">
            {summary.next.map(({ exerciseId, prescription: p }) => {
              const key = catalogOf(data.custom).find((c) => c.id === exerciseId)?.ladder;
              const ladderName =
                p.ladderLevel && key
                  ? LADDERS[key]?.find((l) => l.level === p.ladderLevel)?.name
                  : undefined;
              return (
                <li key={exerciseId}>
                  {`${names[exerciseId]?.name ?? exerciseId}: ${describePrescription(p, ladderName).line}`}
                </li>
              );
            })}
          </ul>
        )}
      </Section>
      {problem ? (
        <p className={layout.error} role="alert">
          {problem}
        </p>
      ) : null}
      <Button variant="secondary" full onClick={() => setConfirm(true)}>
        Delete session
      </Button>
      <Link to={back} className={layout.back}>
        {fromLog ? 'Back to log' : 'Back to lift'}
      </Link>
      <Sheet
        open={confirm}
        title="Delete this session?"
        onClose={() => setConfirm(false)}
      >
        <p>
          The sets are removed from your log, charts and records.{' '}
          {mayRestore
            ? 'If this is your latest session for an exercise, that exercise goes back to the weight it had before. This cannot be undone.'
            : 'Your next weights stay as they are, because this session was finished before the app kept the earlier weights. This cannot be undone.'}
        </p>
        <div className={layout.actions}>
          <Button variant="danger" onClick={() => void remove()}>
            Delete session
          </Button>
          <Button variant="secondary" onClick={() => setConfirm(false)}>
            Keep it
          </Button>
        </div>
      </Sheet>
    </div>
  );
}
