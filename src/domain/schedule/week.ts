import type { WeekStart } from '../../config/app';
import { addDays, daysBetween, weekStartOf, weekdayIndex } from '../dates';

export type Track = 'lift' | 'stretch';

export interface PlanInput {
  track: Track;
  weekStart: WeekStart;
  /** Today, as YYYY-MM-DD. Days before it are never planned. */
  today: string;
  /** Sessions wanted this week. The per-week override if there is one, else the default. */
  target: number;
  /** Preferred weekdays, 0 is Monday. Empty means spread the sessions. */
  preferredDays: readonly number[];
  /** The dates of this track's sessions already done this week. A date repeats for two sessions. */
  doneDates: readonly string[];
  /** The days planned last time, to keep them where they are when nothing has changed. */
  previous: readonly string[];
  /** Days the user placed by hand. They always stay, and count toward the week. */
  pinned?: readonly string[];
  /** Days this track must not use (a rest day, or a session moved off the day). */
  blocked?: readonly string[];
  /**
   * Dates to share with another track (the lift days, for stretch). Stretch goes on those days
   * first, after lifting. When this is given, `previous` is ignored, so stretch follows lifting.
   */
  together?: readonly string[];
}

export interface PlannedWeek {
  /** Future days with a session planned, oldest first. */
  days: string[];
  /** Sessions still to do this week. */
  remaining: number;
  /** Sessions that no longer fit in the days left. */
  shortfall: number;
}

const ADJACENT_PENALTY = 1000;

/** Picks `n` of the sorted `items`, evenly spread from the first to the last. */
function spread(items: readonly string[], n: number): string[] {
  if (n <= 0) return [];
  if (items.length <= n) return [...items];
  if (n === 1) return [items[0]];
  const picked = new Set<string>();
  for (let i = 0; i < n; i++)
    picked.add(items[Math.round((i * (items.length - 1)) / (n - 1))]);
  return [...picked];
}

function combinations<T>(items: readonly T[], size: number): T[][] {
  if (size === 0) return [[]];
  if (items.length < size) return [];
  const [head, ...rest] = items;
  return [
    ...combinations(rest, size - 1).map((c) => [head, ...c]),
    ...combinations(rest, size),
  ];
}

/**
 * Fills in days to reach `total`, keeping `fixed` days where they are. Picks the set that is
 * closest to even spacing from the first open day, and for lifting avoids days next to each
 * other (or next to a lift already done) whenever that is possible.
 */
function fillDays(
  open: readonly string[],
  fixed: readonly string[],
  total: number,
  track: Track,
  doneDates: readonly string[],
): string[] {
  const need = total - fixed.length;
  if (need <= 0) return [...fixed].sort();
  const candidates = open.filter((d) => !fixed.includes(d));
  const n = open.length;

  let best: string[] = [];
  let bestCost = Infinity;
  for (const extra of combinations(candidates, need)) {
    const set = [...fixed, ...extra].sort();
    let cost = 0;
    // Distance from front-loaded even spacing across the open days.
    set.forEach((d, i) => {
      cost += Math.abs(open.indexOf(d) - Math.floor((i * n) / total));
    });
    if (track === 'lift') {
      for (let i = 1; i < set.length; i++) {
        if (daysBetween(set[i - 1], set[i]) === 1) cost += ADJACENT_PENALTY;
      }
      for (const d of set) {
        if (doneDates.some((done) => Math.abs(daysBetween(done, d)) === 1))
          cost += ADJACENT_PENALTY;
      }
    }
    if (cost < bestCost) {
      bestCost = cost;
      best = set;
    }
  }
  return best;
}

/**
 * The days still planned for one track this week (SPEC 4). Pure, so it can run again whenever
 * the target, the preferred days or the history change, and when a planned day goes by.
 *
 * - Remaining sessions are the target minus those done, and never more than the open days.
 * - Open days run from today to the end of the week. Today is open only if nothing of this
 *   track was done today.
 * - Preferred weekdays win. Otherwise days planned last time that are still open stay put
 *   (the latest are dropped first if there are too many), and new days are spread evenly.
 * - A session on an unplanned day lowers the remaining count. A missed planned day is simply
 *   gone, since it is in the past, so its session moves to a later day.
 */
export function planWeek(input: PlanInput): PlannedWeek {
  const start = weekStartOf(input.today, input.weekStart);
  const end = addDays(start, 6);
  const done = input.doneDates.filter((d) => d >= start && d <= end);
  // A target that is not a finite number (NaN, Infinity) plans nothing.
  const wanted = Number.isFinite(input.target) ? Math.floor(input.target) : 0;
  const remaining = Math.max(0, wanted - done.length);

  const first = done.includes(input.today) ? addDays(input.today, 1) : input.today;
  const blocked = new Set(input.blocked ?? []);
  const open: string[] = [];
  for (let d = first; d <= end; d = addDays(d, 1)) if (!blocked.has(d)) open.push(d);

  // Pinned days always stay, so they can raise the count above the target.
  const pinned = [...new Set(input.pinned ?? [])].filter((d) => open.includes(d)).sort();
  const need = Math.max(remaining, pinned.length);
  const count = Math.min(need, open.length);
  const shortfall = need - count;
  if (count === 0) return { days: [], remaining: need, shortfall };

  const preferred = open.filter(
    (d) => !pinned.includes(d) && input.preferredDays.includes(weekdayIndex(d, 'monday')),
  );
  let base: string[];
  if (input.preferredDays.length > 0 && preferred.length > 0) {
    base = preferred;
  } else if (input.together !== undefined) {
    // Share days with the other track first, spread evenly if there are more than needed.
    const shared = open.filter((d) => !pinned.includes(d) && input.together?.includes(d));
    base = spread(shared, count - pinned.length);
  } else {
    // Days planned last time stay put. For lifting, a day next to a lift that was done on an
    // unplanned day is let go, so the rest between lifts is kept.
    const nextToDone = (d: string) =>
      input.track === 'lift' && done.some((x) => Math.abs(daysBetween(x, d)) === 1);
    base = [...new Set(input.previous)]
      .filter((d) => open.includes(d) && !pinned.includes(d) && !nextToDone(d))
      .sort();
  }
  const fixed = [...pinned, ...base].slice(0, count);
  return {
    days: fillDays(open, fixed, count, input.track, done),
    remaining: need,
    shortfall,
  };
}
