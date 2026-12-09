import { setWeekTarget } from '../../data/weekPlan';
import { todayISO } from '../../domain/dates';
import { Stepper } from '../../ui/Stepper';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db';
import { getProfile, getSettings } from '../../data/repos';
import { weekStartOf } from '../../domain/dates';
import { effectiveTarget } from '../../domain/schedule/today';
import type { Track } from '../../domain/schedule/week';

const COPY: Record<Track, { label: string; max: number }> = {
  lift: { label: 'This week: lift sessions', max: 6 },
  stretch: { label: 'This week: stretch sessions', max: 7 },
};

/** This week's target for one track. Changing it replans the rest of the week only. */
export function WeekTarget({ track }: { track: Track }) {
  const today = todayISO();
  const value = useLiveQuery(async () => {
    const [profile, settings] = await Promise.all([getProfile(), getSettings()]);
    const row = await db.weekPlans.get(weekStartOf(today, settings.weekStart));
    return effectiveTarget(
      track === 'lift' ? row?.liftTarget : row?.stretchTarget,
      track === 'lift' ? profile.liftTarget : profile.stretchTarget,
    );
  }, [track, today]);
  if (value === undefined) return null;
  return (
    <Stepper
      label={COPY[track].label}
      value={value}
      min={0}
      max={COPY[track].max}
      onChange={(n) => void setWeekTarget(track, n, todayISO())}
    />
  );
}
