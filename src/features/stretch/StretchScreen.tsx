import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { STRETCH_REGIONS } from '../../data/seed';
import { resetRoutine } from '../../data/stretch';
import { todayISO } from '../../domain/dates';
import { isLongSession, type RoutineRow } from '../../domain/stretch/routine';
import type { SessionRegion } from '../../domain/stretch/session';
import { WeekTarget } from '../today/WeekTarget';
import { Button } from '../../ui/Button';
import { ChoiceChips } from '../../ui/Chips';
import { Section } from '../../ui/Section';
import { Sheet } from '../../ui/Sheet';
import layout from '../../ui/layout.module.css';
import { useStretchContext } from './hooks';
import { buildPlan, hasPairedLift, stretchDetails, todaysRegion } from './plan';
import { STRETCH_SCALED_NOTE } from '../../domain/injury';
import styles from './StretchScreen.module.css';
import { Loading } from '../../ui/Loading';

const REGION_OPTIONS: { value: SessionRegion; label: string }[] = [
  ...STRETCH_REGIONS.map((r) => ({ value: r.index as SessionRegion, label: r.title })),
  { value: 'quick' as SessionRegion, label: 'Quick full body' },
];

function rowText(row: RoutineRow): string {
  const rounds = `${row.rounds} ${row.rounds === 1 ? 'round' : 'rounds'}`;
  return `${row.secs} s · ${rounds} · ${row.sides.join(' / ')}`;
}

export function StretchScreen() {
  const ctx = useStretchContext();
  const navigate = useNavigate();
  // null means "follow the suggestion". A tap on a chip picks a region for this visit.
  // The editor sends the user back here with the region they were editing.
  const location = useLocation();
  const [picked, setPicked] = useState<SessionRegion | null>(() => {
    const from = (location.state as { region?: unknown } | null)?.region;
    return typeof from === 'number' && Number.isInteger(from) && from >= 0 && from <= 6
      ? from
      : null;
  });
  // True once the user chose the regular routine on a lift day.
  const [regular, setRegular] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [problem, setProblem] = useState('');

  if (!ctx) return <Loading />;

  const today = todayISO();
  // After a lift today, the suggestion matches that lift. The user can swap to the regular routine.
  const pairedAvailable = hasPairedLift(ctx, today);
  const region: SessionRegion =
    picked === 'paired' && !pairedAvailable
      ? todaysRegion(ctx)
      : (picked ?? (pairedAvailable && !regular ? 'paired' : todaysRegion(ctx)));
  const plan = buildPlan(ctx, region, today);
  const minutes = Math.max(1, Math.round(plan.totalSec / 60));
  const paired = region === 'paired';
  const quick = region === 'quick' || paired;

  async function restoreSuggested() {
    setProblem('');
    try {
      await resetRoutine(region as number);
      setConfirmReset(false);
    } catch (e) {
      setProblem(
        e instanceof Error ? e.message : 'Could not restore the suggested routine.',
      );
    }
  }

  return (
    <div className={layout.page}>
      <div>
        <h1 className={layout.titleStretch}>Stretch</h1>
        <p>
          {paired
            ? 'You lifted today, so this routine matches the muscles you worked.'
            : picked === null && !quick
            ? 'Suggested next. Pick another region any time.'
            : 'Pick a region, then start.'}
        </p>
      </div>

      <WeekTarget track="stretch" />

      <Section title="Region">
        <ChoiceChips
          label="Region"
          options={
            pairedAvailable
              ? [{ value: 'paired' as SessionRegion, label: 'Match today’s lift' }, ...REGION_OPTIONS]
              : REGION_OPTIONS
          }
          value={region}
          onChange={(value) => {
            setPicked(value);
            setRegular(value !== 'paired');
          }}
        />
      </Section>

      <Section>
        <div className={styles.head}>
          <h2 className={styles.title}>{plan.title}</h2>
          {plan.manual ? <span className={styles.badge}>Edited</span> : null}
        </div>
        <p className={styles.meta}>
          {region === 'quick'
            ? 'Short holds, one round'
            : paired
              ? 'Cool-down for the muscles you lifted'
              : `${plan.bandName} · Week ${plan.week}`}
          {` · about ${minutes} min with warm-up`}
        </p>
        {isLongSession(plan.totalSec) ? (
          <p className={layout.hint}>
            This routine is longer than 20 minutes. Shorten it in the editor, or choose a
            shorter session length in Settings.
          </p>
        ) : null}
        <ol className={styles.rows} aria-label="Routine">
          {plan.rows.map((row, i) => (
            <li key={`${row.id}-${i}`}>
              <span className={styles.rowName}>
                {plan.exercises[row.id]?.name ?? row.id}
              </span>
              <span className={styles.rowMeta}>{rowText(row)}</span>
              {ctx.injured?.has(row.id) ? (
                <span className={styles.rowMeta}>
                  {`${STRETCH_SCALED_NOTE} ${stretchDetails(row.id, ctx.custom)?.easy ?? ''}`.trim()}
                </span>
              ) : null}
            </li>
          ))}
        </ol>
        {problem ? (
          <p className={layout.error} role="alert">
            {problem}
          </p>
        ) : null}
        {paired ? (
          <Button
            variant="secondary"
            onClick={() => {
              setPicked(null);
              setRegular(true);
            }}
          >
            Use regular routine
          </Button>
        ) : null}
        {quick ? null : (
          <Button variant="secondary" onClick={() => navigate(`/stretch/edit/${region}`)}>
            Edit routine
          </Button>
        )}
        {plan.manual && !quick ? (
          <Button variant="secondary" onClick={() => setConfirmReset(true)}>
            Suggested routine
          </Button>
        ) : null}
      </Section>

      <Link to="/stretch/library" className={layout.linkRow}>
        Stretch library
      </Link>

      <div className={styles.footer}>
        <Button full onClick={() => navigate(`/stretch/session/${region}`)}>
          Start session
        </Button>
      </div>

      <Sheet
        open={confirmReset}
        title="Use the suggested routine?"
        onClose={() => setConfirmReset(false)}
      >
        <p>
          This replaces your edited routine for this region with the suggested one. Your
          custom stretches stay in the library.
        </p>
        <div className={layout.actions}>
          <Button onClick={() => void restoreSuggested()}>Use suggested routine</Button>
          <Button variant="secondary" onClick={() => setConfirmReset(false)}>
            Cancel
          </Button>
        </div>
      </Sheet>
    </div>
  );
}
