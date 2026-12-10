import type { CheckIn, LiftSession, StretchSession, WeekPlan } from '../../data/schemas';
import type { Track } from '../../domain/schedule/week';

export const longDate = (date: string) =>
  new Date(`${date}T00:00:00`).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

export type DayKind = 'past' | 'today' | 'future';

export interface DayDetail {
  date: string;
  kind: DayKind;
  /** Tracks planned for this day and not yet done. */
  planned: Track[];
  /** True when this day is a rest day the user chose. */
  rest: boolean;
  lift: LiftSession[];
  stretch: StretchSession[];
  checkIns: CheckIn[];
  /** Nothing planned and nothing done. */
  empty: boolean;
}

/** Everything the day sheet shows for one date. Pure, so it is tested without the screen. */
export function dayDetail(input: {
  date: string;
  today: string;
  week: Pick<WeekPlan, 'days' | 'blocked'> | undefined;
  liftSessions: readonly LiftSession[];
  stretchSessions: readonly StretchSession[];
  checkIns: readonly CheckIn[];
  tracks: { lift: boolean; stretch: boolean };
}): DayDetail {
  const { date, today, tracks } = input;
  const kind: DayKind = date < today ? 'past' : date === today ? 'today' : 'future';
  const lift = tracks.lift
    ? input.liftSessions.filter((s) => s.date === date && s.status === 'done')
    : [];
  const stretch = tracks.stretch
    ? input.stretchSessions.filter((s) => s.date === date && s.completed)
    : [];
  const checkIns = tracks.stretch ? input.checkIns.filter((c) => c.date === date) : [];
  const planned: Track[] =
    kind === 'past'
      ? []
      : (['lift', 'stretch'] as const).filter(
          (t) =>
            tracks[t] &&
            (input.week?.days ?? []).some((d) => d.date === date && d.track === t) &&
            !(t === 'lift' ? lift.length : stretch.length),
        );
  // A rest day blocks every track that is on. A skip or move blocks one track only.
  const on = (['lift', 'stretch'] as const).filter((t) => tracks[t]);
  const rest =
    kind !== 'past' &&
    on.length > 0 &&
    on.every((t) =>
      (input.week?.blocked ?? []).some((b) => b.date === date && b.track === t),
    );
  return {
    date,
    kind,
    planned,
    rest,
    lift,
    stretch,
    checkIns,
    empty:
      planned.length === 0 &&
      lift.length === 0 &&
      stretch.length === 0 &&
      checkIns.length === 0,
  };
}
