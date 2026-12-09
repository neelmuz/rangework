import type { WeekStart } from '../../config/app';
import type { ProgramConfig } from '../../config/program';
import { addDays, weekStartOf } from '../dates';
import { phaseFor, setsAndReps } from '../strength/program';
import { planWeek, type Track } from './week';

/** The per-week override if there is one, else the default target. */
export const effectiveTarget = (override: number | undefined, fallback: number): number =>
  override ?? fallback;

export interface TrackInput {
  target: number;
  preferredDays: readonly number[];
  /** Dates of finished sessions of this track. A date repeats for two sessions. */
  doneDates: readonly string[];
}

export interface WeekRowInput {
  weekStart: WeekStart;
  today: string;
  lift: TrackInput;
  stretch: TrackInput;
  /** The days stored by the last plan for this week. */
  previous: readonly { date: string; track: Track }[];
  liftOverride?: number;
  stretchOverride?: number;
}

export interface WeekRow {
  weekStart: string;
  liftTarget?: number;
  stretchTarget?: number;
  days: { date: string; track: Track }[];
}

/**
 * The `weekPlans` row for the week that holds `today`. Runs `planWeek` for each track. The
 * stored days are the future planned days only. Past days are in the session history.
 */
export function buildWeekRow(input: WeekRowInput): WeekRow {
  const start = weekStartOf(input.today, input.weekStart);
  const days: WeekRow['days'] = [];
  for (const track of ['lift', 'stretch'] as const) {
    const t = input[track];
    const plan = planWeek({
      track,
      weekStart: input.weekStart,
      today: input.today,
      target: t.target,
      preferredDays: t.preferredDays,
      doneDates: t.doneDates,
      previous: input.previous.filter((d) => d.track === track).map((d) => d.date),
    });
    for (const date of plan.days) days.push({ date, track });
  }
  days.sort((a, b) => a.date.localeCompare(b.date) || a.track.localeCompare(b.track));
  const row: WeekRow = { weekStart: start, days };
  if (input.liftOverride !== undefined) row.liftTarget = input.liftOverride;
  if (input.stretchOverride !== undefined) row.stretchTarget = input.stretchOverride;
  return row;
}

export type DotState = 'done' | 'planned' | null;

export interface StripDay {
  date: string;
  /** Weekday initial or short name, from the week start. */
  label: string;
  isToday: boolean;
  lift: DotState;
  stretch: DotState;
}

const SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Seven days from the week start, with a state per track. Done wins over planned. */
export function weekStrip(input: {
  weekStart: WeekStart;
  today: string;
  planned: readonly { date: string; track: Track }[];
  liftDates: readonly string[];
  stretchDates: readonly string[];
}): StripDay[] {
  const start = weekStartOf(input.today, input.weekStart);
  const out: StripDay[] = [];
  for (let i = 0; i < 7; i++) {
    const date = addDays(start, i);
    const state = (track: Track, done: readonly string[]): DotState =>
      done.includes(date)
        ? 'done'
        : input.planned.some((p) => p.date === date && p.track === track)
          ? 'planned'
          : null;
    const label = SHORT[(input.weekStart === 'sunday' ? (i + 6) % 7 : i) % 7];
    out.push({
      date,
      label,
      isToday: date === input.today,
      lift: state('lift', input.liftDates),
      stretch: state('stretch', input.stretchDates),
    });
  }
  return out;
}

export type CardStatus = 'start' | 'done' | 'rest';

/**
 * What a Today card shows. `done` when a session of this track was finished today. `start`
 * when today is a planned day. Otherwise `rest`, and the card offers a way to go anyway.
 */
export function dayStatus(input: {
  today: string;
  track: Track;
  planned: readonly { date: string; track: Track }[];
  doneDates: readonly string[];
}): CardStatus {
  if (input.doneDates.includes(input.today)) return 'done';
  return input.planned.some((p) => p.date === input.today && p.track === input.track)
    ? 'start'
    : 'rest';
}

/** For example "Phase 2: 4x8". */
export function phaseLabel(week: number, program: ProgramConfig): string {
  const phase = phaseFor(week, program);
  const { sets, reps } = setsAndReps(phase, program);
  return `Phase ${phase}: ${sets}x${reps}`;
}
