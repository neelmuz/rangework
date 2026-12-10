import { db } from './db';
import { getProfile, getSettings } from './repos';
import { weekPlanSchema, type Profile, type WeekPlan } from './schemas';
import { addDays, weekStartOf } from '../domain/dates';
import { buildWeekRow, effectiveTarget, type DayMark } from '../domain/schedule/today';
import type { Track } from '../domain/schedule/week';

const TRACKS: Track[] = ['lift', 'stretch'];
const MAX_TARGET: Record<Track, number> = { lift: 6, stretch: 7 };

/** Dates of finished lift sessions and completed stretch sessions (quick ones count). */
export async function doneDatesByTrack(): Promise<{ lift: string[]; stretch: string[] }> {
  const [lift, stretch] = await Promise.all([
    db.liftSessions.where('status').equals('done').toArray(),
    db.stretchSessions.toArray(),
  ]);
  return {
    lift: lift.map((s) => s.date),
    stretch: stretch.filter((s) => s.completed).map((s) => s.date),
  };
}

/** What a caller can change in a week row besides the targets. */
export interface WeekEdit {
  pinned?: DayMark[];
  blocked?: DayMark[];
  setUpAt?: string | null;
}

type Edit = WeekEdit | ((current: WeekPlan | undefined) => WeekEdit);

type Override = Partial<{ lift: number | null; stretch: number | null }>;

/** What a target override can look at while the transaction holds the week. */
export interface PlanContext {
  profile: Profile;
  done: { lift: string[]; stretch: string[] };
}

/**
 * Plans the rest of the week that holds `today` and stores it. Safe to run any number of
 * times: the same inputs give the same row. Only future days move. Past history is untouched.
 *
 * `override` sets a per-week target (a number), clears it (null) or keeps it (undefined).
 * `edit` changes the pins, blocked days or setUpAt in the same transaction.
 */
export async function replanWeek(
  today: string,
  override?: Override | ((current: WeekPlan | undefined, ctx: PlanContext) => Override),
  edit?: Edit,
): Promise<WeekPlan> {
  return db.transaction(
    'rw',
    [db.weekPlans, db.profile, db.settings, db.liftSessions, db.stretchSessions],
    async () => {
      const [profile, settings, done] = await Promise.all([
        getProfile(),
        getSettings(),
        doneDatesByTrack(),
      ]);
      const key = weekStartOf(today, settings.weekStart);
      const stored = await db.weekPlans.get(key);
      const changes =
        typeof override === 'function' ? override(stored, { profile, done }) : override;
      const pick = (track: Track, current: number | undefined) => {
        const o = changes?.[track];
        return o === undefined ? current : o === null ? undefined : o;
      };
      const liftOverride = pick('lift', stored?.liftTarget);
      const stretchOverride = pick('stretch', stored?.stretchTarget);
      const change = typeof edit === 'function' ? edit(stored) : (edit ?? {});
      const pinned = change.pinned ?? stored?.pinned ?? [];
      const blocked = change.blocked ?? stored?.blocked ?? [];
      const setUpAt = change.setUpAt === undefined ? stored?.setUpAt : change.setUpAt;

      // A track that is off plans nothing and ignores its pins.
      const on = profile.tracks;
      const row = buildWeekRow({
        weekStart: settings.weekStart,
        today,
        lift: {
          target: on.lift ? effectiveTarget(liftOverride, profile.liftTarget) : 0,
          preferredDays: profile.preferredLiftDays,
          doneDates: done.lift,
        },
        // No preferred stretch days exist, so stretch shares the lift days, then spreads.
        stretch: {
          target: on.stretch
            ? effectiveTarget(stretchOverride, profile.stretchTarget)
            : 0,
          preferredDays: [],
          doneDates: done.stretch,
        },
        previous: stored?.days ?? [],
        liftOverride,
        stretchOverride,
        pinned: pinned.filter((m) => on[m.track]),
        blocked,
        setUpAt: setUpAt ?? undefined,
      });
      // Pins of a track that is off are not planned, but they stay, so turning it back on
      // brings them back.
      row.pinned = [
        ...row.pinned,
        ...pinned.filter((m) => !on[m.track] && m.date >= today),
      ];
      const parsed = weekPlanSchema.parse(row);
      if (JSON.stringify(parsed) !== JSON.stringify(stored))
        await db.weekPlans.put(parsed);
      return parsed;
    },
  );
}

/** Sets this week's target for one track and replans the rest of the week. */
export const setWeekTarget = (track: Track, value: number, today: string) =>
  replanWeek(today, { [track]: value });

/** Goes back to the default target for one track. */
export const clearWeekTarget = (track: Track, today: string) =>
  replanWeek(today, { [track]: null });

const same = (a: DayMark, b: DayMark) => a.date === b.date && a.track === b.track;
const without = (marks: readonly DayMark[], drop: (m: DayMark) => boolean) =>
  marks.filter((m) => !drop(m));
const unique = (marks: DayMark[]) =>
  marks.filter((m, i, all) => all.findIndex((x) => same(x, m)) === i);

async function checkDay(date: string, today: string) {
  const { weekStart } = await getSettings();
  const start = weekStartOf(today, weekStart);
  if (date < today || date > addDays(start, 6)) {
    throw new Error('Pick a day from today to the end of this week.');
  }
}

/**
 * Turns a day into a rest day for every track. A session planned there moves to the next free
 * day this week, or is dropped if the week has no room left.
 */
export async function restDay(date: string, today: string): Promise<WeekPlan> {
  await checkDay(date, today);
  return replanWeek(today, undefined, (cur) => ({
    pinned: without(cur?.pinned ?? [], (m) => m.date === date),
    blocked: unique([
      ...without(cur?.blocked ?? [], (m) => m.date === date),
      ...TRACKS.map((track) => ({ date, track })),
    ]),
  }));
}

/** Clears every pin and block on a day, so the planner may use it again. */
export async function restoreDay(date: string, today: string): Promise<WeekPlan> {
  await checkDay(date, today);
  return replanWeek(today, undefined, (cur) => ({
    pinned: without(cur?.pinned ?? [], (m) => m.date === date),
    blocked: without(cur?.blocked ?? [], (m) => m.date === date),
  }));
}

/**
 * Puts a session of one track on a day. The count for the week goes up if the day is extra.
 * `from` is the day it moves off. That day is blocked for this track only.
 */
export async function placeSession(
  track: Track,
  date: string,
  today: string,
  from?: string,
): Promise<WeekPlan> {
  await checkDay(date, today);
  if (from !== undefined) await checkDay(from, today);
  const mark = { date, track };
  return replanWeek(
    today,
    (cur, ctx) => {
      const planned = cur?.days.some((d) => same(d, mark)) ?? false;
      const doneToday = ctx.done[track].includes(date);
      // The count rises only when this adds a session that can really happen. A move keeps
      // the count. A track that is off, or a day it was already done, adds nothing.
      const adds =
        from === undefined && !planned && ctx.profile.tracks[track] && !doneToday;
      if (!adds) return {};
      const base = effectiveTarget(
        track === 'lift' ? cur?.liftTarget : cur?.stretchTarget,
        track === 'lift' ? ctx.profile.liftTarget : ctx.profile.stretchTarget,
      );
      return { [track]: Math.min(MAX_TARGET[track], base + 1) };
    },
    (cur) => ({
      pinned: unique([
        ...without(
          cur?.pinned ?? [],
          (m) => same(m, mark) || (from !== undefined && same(m, { date: from, track })),
        ),
        mark,
      ]),
      blocked: unique([
        ...without(cur?.blocked ?? [], (m) => same(m, mark)),
        ...(from !== undefined && from !== date ? [{ date: from, track }] : []),
      ]),
    }),
  );
}
/** Removes a session of one track from a day. The week keeps its count, so it moves later. */
export async function skipSession(
  track: Track,
  date: string,
  today: string,
): Promise<WeekPlan> {
  await checkDay(date, today);
  return replanWeek(today, undefined, (cur) => ({
    pinned: without(cur?.pinned ?? [], (m) => same(m, { date, track })),
    blocked: unique([...(cur?.blocked ?? []), { date, track }]),
  }));
}

/** Marks this week as planned. */
export const confirmWeek = (today: string, nowIso: string) =>
  replanWeek(today, undefined, { setUpAt: nowIso });

export interface WeekSetupInput {
  /** Sessions wanted. Days picked above this raise it. */
  count: number;
  /** Exact days to use. Empty means let the planner choose. */
  days: string[];
}

/**
 * The "Plan this week" sheet. Sets each track's count and pinned days for the week, and marks
 * the week as planned. Days are from today to the end of the week.
 */
export async function setupWeek(
  input: Partial<Record<Track, WeekSetupInput>>,
  today: string,
  nowIso: string,
): Promise<WeekPlan> {
  for (const track of TRACKS) {
    for (const d of input[track]?.days ?? []) await checkDay(d, today);
  }
  return replanWeek(
    today,
    (_cur, ctx) => {
      const override: Override = {};
      for (const track of TRACKS) {
        const t = input[track];
        if (!t) continue;
        // A day that is today and already done cannot hold another session.
        const days = new Set(
          t.days.filter((d) => !ctx.done[track].includes(d) || d !== today),
        );
        const count = Math.min(MAX_TARGET[track], Math.max(t.count, days.size));
        const normal =
          track === 'lift' ? ctx.profile.liftTarget : ctx.profile.stretchTarget;
        // Only a count that differs from the profile is stored, so a later change to the
        // profile target still applies to this week.
        override[track] = count === normal ? null : count;
      }
      return override;
    },
    (cur) => ({
      pinned: unique([
        ...without(cur?.pinned ?? [], (m) => input[m.track] !== undefined),
        ...TRACKS.flatMap((track) =>
          [...new Set(input[track]?.days ?? [])]
            .slice(0, MAX_TARGET[track])
            .map((date) => ({ date, track })),
        ),
      ]),
      // A day picked for a track is no longer blocked for it. Other blocks stay.
      blocked: without(cur?.blocked ?? [], (m) =>
        (input[m.track]?.days ?? []).includes(m.date),
      ),
      setUpAt: nowIso,
    }),
  );
}
