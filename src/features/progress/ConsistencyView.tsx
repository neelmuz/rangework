import { useState } from 'react';
import { finishedSessions } from '../../data/liftContext';
import {
  dayKinds,
  monthGrid,
  shiftMonth,
  streakWeeks,
  totals,
  weekSummaries,
} from '../../domain/progress';
import { Button } from '../../ui/Button';
import { Section } from '../../ui/Section';
import { CalendarHeatmap, Ring } from '../../ui/charts';
import layout from '../../ui/layout.module.css';
import type { ProgressData } from './hooks';
import styles from './Progress.module.css';

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const monthTitle = (month: string) => {
  const [y, m] = month.split('-').map(Number);
  return `${MONTH_NAMES[m - 1]} ${y}`;
};

export function ConsistencyView({ data, today }: { data: ProgressData; today: string }) {
  const { lift, stretchSessions, weekPlans } = data;
  const [month, setMonth] = useState(today.slice(0, 7));
  const weekStart = lift.settings.weekStart;
  const tracks = lift.profile.tracks;

  const liftDone = finishedSessions(lift.sessions);
  const stretchDone = stretchSessions.filter((s) => s.completed);
  const liftDates = liftDone.map((s) => s.date);
  const stretchDates = stretchDone.map((s) => s.date);
  const all = [...liftDates, ...stretchDates].sort();
  const empty = all.length === 0;

  const weeks = weekSummaries({
    from: all[0] ?? today,
    today,
    weekStart,
    liftDates,
    stretchDates,
    // A track that is off has a target of 0, so it never blocks the streak.
    overrides: weekPlans.map((w) => ({
      ...w,
      ...(tracks.lift ? {} : { liftTarget: 0 }),
      ...(tracks.stretch ? {} : { stretchTarget: 0 }),
    })),
    defaults: {
      lift: tracks.lift ? lift.profile.liftTarget : 0,
      stretch: tracks.stretch ? lift.profile.stretchTarget : 0,
    },
  });
  const thisWeek = weeks[weeks.length - 1];
  const streak = streakWeeks(weeks);
  const sum = totals(
    liftDone.map((s) => ({
      seconds: s.endedAt
        ? Math.max(0, (Date.parse(s.endedAt) - Date.parse(s.startedAt)) / 1000)
        : 0,
    })),
    stretchDone.map((s) => ({ seconds: s.durationSec })),
  );

  return (
    <>
      <Section title="This week">
        <div className={styles.rings}>
          {tracks.lift ? (
            <Ring
              label="Lift"
              done={thisWeek.lift.done}
              target={thisWeek.lift.target}
              color="lift"
            />
          ) : null}
          {tracks.stretch ? (
            <Ring
              label="Stretch"
              done={thisWeek.stretch.done}
              target={thisWeek.stretch.target}
              color="stretch"
            />
          ) : null}
        </div>
        <p className={layout.hint}>
          Streak: {streak} {streak === 1 ? 'week' : 'weeks'} with{' '}
          {tracks.lift && tracks.stretch ? 'both targets' : 'the target'} met. Rest days
          never break it.
        </p>
      </Section>

      <Section title={monthTitle(month)}>
        <CalendarHeatmap
          label={monthTitle(month)}
          rows={monthGrid(month, weekStart)}
          kinds={dayKinds(liftDates, stretchDates)}
          today={today}
          weekStart={weekStart}
        />
        {empty ? <p className={layout.hint}>Finish a session to see it here.</p> : null}
        <div className={styles.monthNav}>
          <Button variant="secondary" onClick={() => setMonth(shiftMonth(month, -1))}>
            Previous month
          </Button>
          <Button
            variant="secondary"
            disabled={month >= today.slice(0, 7)}
            onClick={() => setMonth(shiftMonth(month, 1))}
          >
            Next month
          </Button>
        </div>
      </Section>

      <Section title="Totals">
        <dl className={styles.totals}>
          <div>
            <dt>Lift sessions</dt>
            <dd className="num">{sum.liftSessions}</dd>
          </div>
          <div>
            <dt>Lift minutes</dt>
            <dd className="num">{sum.liftMinutes}</dd>
          </div>
          <div>
            <dt>Stretch sessions</dt>
            <dd className="num">{sum.stretchSessions}</dd>
          </div>
          <div>
            <dt>Stretch minutes</dt>
            <dd className="num">{sum.stretchMinutes}</dd>
          </div>
        </dl>
      </Section>
    </>
  );
}
