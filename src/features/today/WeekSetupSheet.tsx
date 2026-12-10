import { useState } from 'react';
import { setupWeek, type WeekSetupInput } from '../../data/weekPlan';
import type { WeekPlan } from '../../data/schemas';
import type { WeekStart } from '../../config/app';
import { addDays, weekStartOf } from '../../domain/dates';
import { effectiveTarget } from '../../domain/schedule/today';
import type { Track } from '../../domain/schedule/week';
import { Button } from '../../ui/Button';
import { Sheet } from '../../ui/Sheet';
import { Stepper } from '../../ui/Stepper';
import layout from '../../ui/layout.module.css';
import styles from './DaySheet.module.css';

const LABEL: Record<Track, string> = {
  lift: 'Lift sessions',
  stretch: 'Stretch sessions',
};
const MAX: Record<Track, number> = { lift: 6, stretch: 7 };

const shortDay = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
  });

interface Props {
  open: boolean;
  today: string;
  weekStart: WeekStart;
  week: WeekPlan | undefined;
  tracks: { lift: boolean; stretch: boolean };
  profileTargets: { lift: number; stretch: number };
  onClose: () => void;
}

/** Sets how many sessions and, if wanted, which days. Saving marks the week as planned. */
export function WeekSetupSheet(props: Props) {
  const { open, today, tracks } = props;
  const names = (['lift', 'stretch'] as const).filter((t) => tracks[t]);
  const start = weekStartOf(today, props.weekStart);
  const days: string[] = [];
  for (let x = today; x <= addDays(start, 6); x = addDays(x, 1)) days.push(x);

  const initial = (t: Track): WeekSetupInput => ({
    count: effectiveTarget(
      t === 'lift' ? props.week?.liftTarget : props.week?.stretchTarget,
      props.profileTargets[t],
    ),
    days: (props.week?.pinned ?? []).filter((m) => m.track === t).map((m) => m.date),
  });
  const [form, setForm] = useState<Partial<Record<Track, WeekSetupInput>>>({});
  const value = (t: Track) => form[t] ?? initial(t);
  const set = (t: Track, v: WeekSetupInput) => setForm((f) => ({ ...f, [t]: v }));
  const [error, setError] = useState('');
  // Closing without saving drops the edits, so the next open starts from the stored week.
  const close = () => {
    setForm({});
    setError('');
    props.onClose();
  };

  async function save(suggest: boolean) {
    setError('');
    const input: Partial<Record<Track, WeekSetupInput>> = {};
    for (const t of names) {
      const v = value(t);
      input[t] = suggest ? { count: v.count, days: [] } : v;
    }
    try {
      await setupWeek(input, today, new Date().toISOString());
      close();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That did not work.');
    }
  }

  return (
    <Sheet open={open} title="Plan this week" onClose={close}>
      <div className={styles.body}>
        <p className={layout.hint}>
          The app suggests days. Pick your own if you want exact days.
        </p>
        {names.map((t) => {
          const v = value(t);
          return (
            <div key={t} role="group" aria-label={`${LABEL[t]} days`}>
              <Stepper
                label={LABEL[t]}
                value={Math.max(v.count, v.days.length)}
                min={Math.max(0, v.days.length)}
                max={MAX[t]}
                onChange={(n) => set(t, { ...v, count: n })}
              />
              <div className={styles.chips}>
                {days.map((day) => {
                  const on = v.days.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      className={styles.chip}
                      aria-pressed={on}
                      aria-label={`${LABEL[t]} on ${shortDay(day)}`}
                      disabled={!on && v.days.length >= MAX[t]}
                      onClick={() =>
                        set(t, {
                          ...v,
                          days: on ? v.days.filter((x) => x !== day) : [...v.days, day],
                        })
                      }
                    >
                      {shortDay(day)}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
        {error ? (
          <p role="alert" className={layout.hint}>
            {error}
          </p>
        ) : null}
        <Button full onClick={() => void save(false)}>
          Save
        </Button>
        <Button variant="secondary" full onClick={() => void save(true)}>
          Use the suggestion
        </Button>
      </div>
    </Sheet>
  );
}
