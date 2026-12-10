import { addDays, weekIndex } from '../dates';
import { bandInWeek, feedbackByWeek, type CheckInBands } from '../stretch/bands';

export interface CheckInRecord extends CheckInBands {
  measurements: {
    unit: 'in' | 'cm';
    sitReach?: number;
    fingertipFloor?: number;
    frontSplit?: number;
    sideSplit?: number;
  };
}

export type MeasurementKey = 'sitReach' | 'fingertipFloor' | 'frontSplit' | 'sideSplit';

export const MEASUREMENTS: { key: MeasurementKey; label: string; hint: string }[] = [
  { key: 'sitReach', label: 'Sit and reach', hint: 'Further is better.' },
  {
    key: 'fingertipFloor',
    label: 'Fingertips to floor',
    hint: 'Standing forward fold. Distance from fingertips to the floor. Smaller is better.',
  },
  {
    key: 'frontSplit',
    label: 'Front split gap',
    hint: 'Distance from hips to the floor. Smaller is better.',
  },
  {
    key: 'sideSplit',
    label: 'Side split gap',
    hint: 'Distance from hips to the floor. Smaller is better.',
  },
];

const CM_PER_IN = 2.54;

export function convertLength(value: number, from: 'in' | 'cm', to: 'in' | 'cm'): number {
  if (from === to) return value;
  return from === 'in' ? value * CM_PER_IN : value / CM_PER_IN;
}

/** The latest check-in dated on or before `date`. */
export function checkInOn<T extends { date: string }>(
  checkIns: readonly T[],
  date: string,
): T | undefined {
  // The latest check-in on or before the date. On a tie the one listed last wins. One pass,
  // no sorting, because bandSeries calls this once per week.
  let best: T | undefined;
  for (const c of checkIns) {
    if (c.date <= date && (best === undefined || c.date >= best.date)) best = c;
  }
  return best;
}

export interface BandPoint {
  date: string;
  value: number;
}

/**
 * One point per program week, from week 1 to the current week, giving the band used that
 * week. Each point is dated on the first day of its week. A check-in counts from the week it
 * was done, as it does on the Stretch tab.
 */
export function bandSeries(o: {
  region: number;
  profileBands: readonly number[];
  feedbackRows: ReadonlyArray<{
    week: number;
    region: number;
    rating: 'easy' | 'right' | 'hard';
    pain: boolean;
  }>;
  checkIns: readonly CheckInBands[];
  startDate: string;
  today: string;
}): BandPoint[] {
  const last = weekIndex(o.startDate, o.today);
  const feedback = feedbackByWeek(o.feedbackRows, o.region);
  const out: BandPoint[] = [];
  for (let week = 1; week <= last; week++) {
    const first = addDays(o.startDate, (week - 1) * 7);
    const end = addDays(first, 6);
    out.push({
      date: first,
      value: bandInWeek({
        region: o.region,
        profileBands: o.profileBands,
        feedback,
        checkIn: checkInOn(o.checkIns, end < o.today ? end : o.today),
        startDate: o.startDate,
        week,
      }),
    });
  }
  return out;
}

/** Points for one measurement, in `unit`. Check-ins without a value are skipped. */
export function measurementSeries(
  checkIns: readonly CheckInRecord[],
  key: MeasurementKey,
  unit: 'in' | 'cm',
): BandPoint[] {
  return [...checkIns]
    .sort((a, b) => a.date.localeCompare(b.date))
    .flatMap((c) => {
      const v = c.measurements[key];
      return v === undefined
        ? []
        : [{ date: c.date, value: convertLength(v, c.measurements.unit, unit) }];
    });
}

/** The date the next check-in is due, or undefined when reminders are off or there is no anchor. */
export function nextCheckInDate(
  lastCheckIn: string | undefined,
  startedOn: string | undefined,
  weeks: number,
): string | undefined {
  const since = lastCheckIn ?? startedOn;
  if (!since || weeks <= 0) return undefined;
  return addDays(since, weeks * 7);
}
