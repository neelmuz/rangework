import { setWeekTarget } from '../../data/weekPlan';
import { useState } from 'react';
import { useToday } from './useToday';
import { Stepper } from '../../ui/Stepper';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db';
import { getProfile, getSettings } from '../../data/repos';
import { weekStartOf } from '../../domain/dates';
import { effectiveTarget } from '../../domain/schedule/today';
import type { Track } from '../../domain/schedule/week';
import styles from './WeekTarget.module.css';

const COPY: Record<Track, { label: string; short: string; max: number }> = {
  lift: { label: 'This week: lift sessions', short: 'Lift sessions this week', max: 6 },
  stretch: {
    label: 'This week: stretch sessions',
    short: 'Stretch sessions this week',
    max: 7,
  },
};

/** This week's target for one track. Changing it replans the rest of the week only. */
export function WeekTarget({ track }: { track: Track }) {
  const today = useToday();
  // The value just tapped, and the stored value it was tapped from. It shows until the stored
  // value changes, so quick taps stack instead of each starting from the old number.
  const [tapped, setTapped] = useState<{ n: number; from: number } | null>(null);
  const value = useLiveQuery(async () => {
    const [profile, settings] = await Promise.all([getProfile(), getSettings()]);
    const row = await db.weekPlans.get(weekStartOf(today, settings.weekStart));
    return effectiveTarget(
      track === 'lift' ? row?.liftTarget : row?.stretchTarget,
      track === 'lift' ? profile.liftTarget : profile.stretchTarget,
    );
  }, [track, today]);
  if (value === undefined) return null;
  const shown = tapped && tapped.from === value ? tapped.n : value;
  return (
    <div className={styles.target}>
      <span
        className={`${styles.targetLabel} ${track === 'lift' ? styles.markLift : styles.markStretch}`}
        aria-hidden="true"
      >
        {COPY[track].short}
      </span>
      <Stepper
        label={COPY[track].label}
        value={shown}
        min={0}
        max={COPY[track].max}
        onChange={(n) => {
          setTapped({ n, from: value });
          void setWeekTarget(track, n, today);
        }}
      />
    </div>
  );
}
