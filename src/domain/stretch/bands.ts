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
 * The band to use in `week`. It starts at the baseline and applies the feedback of every
 * earlier week. Feedback for the current week changes next week, never today.
 */
export function levelFor(
  baseline: number,
  feedback: FeedbackByWeek,
  week: number,
): number {
  let level = clamp(baseline);
  for (let w = 1; w < week; w++) {
    const f = feedback[w];
    if (f) level = adjust(level, f.rating, f.pain);
  }
  return level;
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
