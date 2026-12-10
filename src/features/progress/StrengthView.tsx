import { useMemo, useState } from 'react';
import { detailsOf, lastDoneByExercise, setHistory } from '../../data/liftContext';
import type { PR } from '../../domain/strength/e1rm';
import {
  exercisesWithHistory,
  muscleWeek,
  prTimeline,
  sessionSeries,
} from '../../domain/progress';
import { addDays, weekStartOf } from '../../domain/dates';
import { fromKg } from '../../domain/units';
import { Button } from '../../ui/Button';
import { Section } from '../../ui/Section';
import { BarChart, LineChart, shortDate, trimNumber } from '../../ui/charts';
import layout from '../../ui/layout.module.css';
import type { ProgressData } from './hooks';
import styles from './Progress.module.css';

const prText = (pr: PR, show: (kg: number) => string): string => {
  switch (pr.type) {
    case 'heaviest':
      return `Heaviest set: ${show(pr.value)}`;
    case 'e1rm':
      return `Best e1RM: ${show(pr.value)}`;
    case 'reps_at_load':
      return `Most reps at ${show(pr.loadKg ?? 0)}: ${pr.value}`;
    case 'ladder_level':
      return `Highest level: ${pr.value}`;
    case 'ladder_reps':
      return `Most reps at level ${pr.level}: ${pr.value}`;
  }
};

export function StrengthView({ data, today }: { data: ProgressData; today: string }) {
  const { lift } = data;
  const unit = lift.settings.units;
  // These read every logged set. They depend only on the data, so a tap on the exercise
  // picker or the week arrows does not run them again.
  const history = useMemo(
    () => setHistory(lift.sessions, lift.sets),
    [lift.sessions, lift.sets],
  );
  const ids = useMemo(() => exercisesWithHistory(history), [history]);
  const names = useMemo(() => detailsOf(lift.custom), [lift.custom]);
  const nameOf = (id: string) => names[id]?.name ?? id;
  const recent = useMemo(
    () => lastDoneByExercise(lift.sessions, lift.sets),
    [lift.sessions, lift.sets],
  );
  const [picked, setPicked] = useState<string | null>(null);
  const [anchor, setAnchor] = useState(today);
  const sorted = useMemo(
    () => [...ids].sort((a, b) => (recent[b] ?? '').localeCompare(recent[a] ?? '')),
    [ids, recent],
  );
  const id = picked && ids.includes(picked) ? picked : sorted[0];
  const series = useMemo(() => (id ? sessionSeries(history, id) : []), [history, id]);
  const prs = useMemo(() => (id ? prTimeline(history, id).reverse() : []), [history, id]);
  const sets = useMemo(
    () => muscleWeek(history, names, lift.settings.weekStart, anchor),
    [history, names, lift.settings.weekStart, anchor],
  );

  const show = (kg: number) => `${trimNumber(fromKg(kg, unit))} ${unit}`;
  // Charts get values in the display unit, so the gridlines land on round numbers.
  const shown = (v: number) => `${trimNumber(v)} ${unit}`;

  if (ids.length === 0) {
    return (
      <Section>
        <p>Finish a lift session to see your strength charts.</p>
      </Section>
    );
  }

  const line = (pick: 'e1rm' | 'bestLoad' | 'volume') =>
    series.flatMap((p) => {
      const v = p[pick];
      return v === undefined ? [] : [{ date: p.date, value: fromKg(v, unit) }];
    });
  const e1 = line('e1rm');
  const best = line('bestLoad');
  const vol = line('volume');

  const bars = Object.entries(sets)
    .filter(([, n]) => n > 0)
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b))
    .map(([m, n]) => ({ label: m.replace(/_/g, ' '), value: n }));
  const weekStart = weekStartOf(anchor, lift.settings.weekStart);
  const isCurrent = weekStart === weekStartOf(today, lift.settings.weekStart);

  return (
    <>
      <Section title="Exercise">
        <select
          className={styles.select}
          aria-label="Exercise"
          value={id}
          onChange={(e) => setPicked(e.target.value)}
        >
          {sorted.map((x) => (
            <option key={x} value={x}>
              {nameOf(x)}
            </option>
          ))}
        </select>
      </Section>

      {e1.length + best.length + vol.length === 0 ? (
        <Section>
          <p>This exercise has no load to chart.</p>
        </Section>
      ) : (
        <>
          <Section title="Estimated 1RM">
            {e1.length ? (
              <LineChart label="Estimated 1RM" points={e1} format={shown} color="lift" />
            ) : (
              <p className={layout.hint}>
                Sets of 1 to 10 reps with a load give an estimate.
              </p>
            )}
          </Section>
          <Section title="Best set">
            <LineChart label="Best set" points={best} format={shown} color="lift" />
          </Section>
          <Section title="Session volume">
            <LineChart label="Session volume" points={vol} format={shown} color="lift" />
          </Section>
        </>
      )}

      <Section title="Records">
        {prs.length === 0 ? (
          <p className={layout.hint}>Records show once a lift beats an earlier one.</p>
        ) : (
          <ul className={styles.prs}>
            {prs.map((p, i) => (
              <li key={`${p.type}-${p.date}-${i}`}>
                <span>{prText(p, show)}</span>
                <span className={layout.hint}>{shortDate(p.date)}</span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Hard sets per muscle">
        <p className={layout.hint}>
          Week of {shortDate(weekStart)}. The line marks 10 sets.
        </p>
        {bars.length === 0 ? (
          <p>No sets this week.</p>
        ) : (
          <BarChart
            label="Hard sets per muscle"
            unit="sets"
            color="lift"
            bars={bars}
            reference={{ value: 10, label: '10 sets' }}
          />
        )}
        <div className={styles.monthNav}>
          <Button variant="secondary" onClick={() => setAnchor(addDays(anchor, -7))}>
            Previous week
          </Button>
          <Button
            variant="secondary"
            disabled={isCurrent}
            onClick={() => setAnchor(addDays(anchor, 7))}
          >
            Next week
          </Button>
        </div>
      </Section>
    </>
  );
}
