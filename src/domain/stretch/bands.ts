import { weekIndex } from '../dates';

// Flexibility bands, ported from legacy/adaptive.js. A band is 0 to 3:
// Beginner, Intermediate, Advanced, Athlete / very flexible.

export const LEVEL_MAX = 3;

export type Rating = 'easy' | 'right' | 'hard';

export interface WeekFeedback {
  rating: Rating;
  pain: boolean;
}

/** Feedback for one region, keyed by program week (1 and up). */
export type FeedbackByWeek = Record<number, WeekFeedback>;

const clamp = (n: number) => Math.max(0, Math.min(LEVEL_MAX, n));

/** One week of feedback. Pain or "hard" lowers the band, "easy" raises it, "right" keeps it. */
export function adjust(level: number, rating: Rating, pain: boolean): number {
  const delta = pain || rating === 'hard' ? -1 : rating === 'easy' ? 1 : 0;
  return clamp(level + delta);
}

/**
 * The band to use in `week`. It starts at the baseline and applies the feedback of weeks
 * `fromWeek` up to `week - 1`. Feedback for the current week changes next week, never today.
 * Feedback before `fromWeek` is ignored, which is how a check-in resets the baseline.
 */
export function levelFrom(
  baseline: number,
  feedback: FeedbackByWeek,
  fromWeek: number,
  week: number,
): number {
  let level = clamp(baseline);
  for (let w = fromWeek; w < week; w++) {
    const f = feedback[w];
    if (f) level = adjust(level, f.rating, f.pain);
  }
  return level;
}

/** The band in `week` from the profile baseline, with no check-in. */
export function levelFor(
  baseline: number,
  feedback: FeedbackByWeek,
  week: number,
): number {
  return levelFrom(baseline, feedback, 1, week);
}

/** Shapes stored feedback rows into the week map for one region. */
export function feedbackByWeek(
  rows: ReadonlyArray<{ week: number; region: number; rating: Rating; pain: boolean }>,
  region: number,
): FeedbackByWeek {
  const out: FeedbackByWeek = {};
  for (const r of rows) {
    if (r.region === region) out[r.week] = { rating: r.rating, pain: r.pain };
  }
  return out;
}

export interface CheckInBands {
  date: string;
  bands: readonly number[];
}

/**
 * The band for one region in `week`, given the check-in in effect (if any). A check-in resets
 * the baseline: its band is the start, and only feedback from weeks after its own week counts.
 * `startDate` is day 1 of program week 1.
 */
export function bandInWeek(o: {
  region: number;
  profileBands: readonly number[];
  feedback: FeedbackByWeek;
  checkIn?: CheckInBands;
  startDate: string;
  week: number;
}): number {
  if (!o.checkIn) return levelFrom(o.profileBands[o.region] ?? 0, o.feedback, 1, o.week);
  const fromWeek = weekIndex(o.startDate, o.checkIn.date) + 1;
  return levelFrom(o.checkIn.bands[o.region] ?? 0, o.feedback, fromWeek, o.week);
}
