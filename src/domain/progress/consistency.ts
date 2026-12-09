import type { WeekStart } from '../../config/app';
import { addDays, weekStartOf } from '../dates';

export type DayKind = 'lift' | 'stretch' | 'both';

/** Which track or tracks have a finished session on each date. */
export function dayKinds(
  liftDates: readonly string[],
  stretchDates: readonly string[],
): Map<string, DayKind> {
  const lift = new Set(liftDates);
  const stretch = new Set(stretchDates);
  const out = new Map<string, DayKind>();
  for (const d of new Set([...lift, ...stretch])) {
    out.set(d, lift.has(d) && stretch.has(d) ? 'both' : lift.has(d) ? 'lift' : 'stretch');
  }
  return out;
}

export interface GridDay {
  date: string;
  inMonth: boolean;
}

/** The weeks that cover a month (`YYYY-MM`), as rows of 7 days from the week start. */
export function monthGrid(month: string, weekStart: WeekStart): GridDay[][] {
  const first = `${month}-01`;
  const [y, m] = month.split('-').map(Number);
  const last = addDays(
    `${y + Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, '0')}-01`,
    -1,
  );
  const rows: GridDay[][] = [];
  for (
    let start = weekStartOf(first, weekStart);
    start <= last;
    start = addDays(start, 7)
  ) {
    rows.push(
      Array.from({ length: 7 }, (_, i) => {
        const date = addDays(start, i);
        return { date, inMonth: date.startsWith(month) };
      }),
    );
  }
  return rows;
}

/** The month before or after `YYYY-MM`. */
export function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split('-').map(Number);
  const index = y * 12 + (m - 1) + by;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
}

export interface TrackWeek {
  done: number;
  target: number;
}

export interface WeekSummary {
  weekStart: string;
  lift: TrackWeek;
  stretch: TrackWeek;
  /** Both targets met. A target of 0 is met with no sessions. */
  met: boolean;
}

export interface WeekOverrides {
  weekStart: string;
  liftTarget?: number;
  stretchTarget?: number;
}

/**
 * One summary per week from the week of `from` to the week of `today`. Targets are the stored
 * override for that week, else the current default (past defaults are not kept).
 */
export function weekSummaries(input: {
  from: string;
  today: string;
  weekStart: WeekStart;
  liftDates: readonly string[];
  stretchDates: readonly string[];
  overrides: readonly WeekOverrides[];
  defaults: { lift: number; stretch: number };
}): WeekSummary[] {
  const out: WeekSummary[] = [];
  const last = weekStartOf(input.today, input.weekStart);
  for (
    let start = weekStartOf(input.from, input.weekStart);
    start <= last;
    start = addDays(start, 7)
  ) {
    const end = addDays(start, 6);
    const count = (dates: readonly string[]) =>
      dates.filter((d) => d >= start && d <= end).length;
    const over = input.overrides.find((o) => o.weekStart === start);
    const lift = {
      done: count(input.liftDates),
      target: over?.liftTarget ?? input.defaults.lift,
    };
    const stretch = {
      done: count(input.stretchDates),
      target: over?.stretchTarget ?? input.defaults.stretch,
    };
    out.push({
      weekStart: start,
      lift,
      stretch,
      met: lift.done >= lift.target && stretch.done >= stretch.target,
    });
  }
  return out;
}

/**
 * Weeks in a row where both targets were met. Rest days never break it, since only the
 * weekly counts matter. The current week adds one once it is met, and never breaks the streak
 * while it is still open.
 */
export function streakWeeks(summaries: readonly WeekSummary[]): number {
  if (summaries.length === 0) return 0;
  const current = summaries[summaries.length - 1];
  let streak = current.met ? 1 : 0;
  for (let i = summaries.length - 2; i >= 0 && summaries[i].met; i--) streak++;
  return streak;
}

export interface Totals {
  liftSessions: number;
  stretchSessions: number;
  liftMinutes: number;
  stretchMinutes: number;
}

export function totals(
  lift: readonly { seconds: number }[],
  stretch: readonly { seconds: number }[],
): Totals {
  const minutes = (rows: readonly { seconds: number }[]) =>
    Math.round(rows.reduce((sum, r) => sum + r.seconds, 0) / 60);
  return {
    liftSessions: lift.length,
    stretchSessions: stretch.length,
    liftMinutes: minutes(lift),
    stretchMinutes: minutes(stretch),
  };
}
