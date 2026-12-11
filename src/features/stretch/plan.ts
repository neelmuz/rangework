import { sameCalendarWeek, todayISO, weekIndex } from '../../domain/dates';
import { checkInOn } from '../../domain/progress';
import { bandInWeek, feedbackByWeek } from '../../domain/stretch/bands';
import {
  generatePairedRoutine,
  generateQuickFullBody,
  generateRoutine,
  type PairCandidate,
  totalSeconds,
  type ExerciseLookup,
  type RoutineRow,
} from '../../domain/stretch/routine';
import type { SessionRegion } from '../../domain/stretch/session';
import { buildStretchQueue, nextUncovered } from '../../domain/schedule/queue';
import { BANDS, STRETCH_REGIONS, STRETCH_SOURCES, seedStretches } from '../../data/seed';
import type {
  CheckIn,
  Meta,
  Profile,
  SettingsRow,
  StretchExercise,
  StretchFeedback,
  StretchRoutine,
  StretchSession,
} from '../../data/schemas';

/** Everything the stretch screens read, in one value. */
export interface StretchContext {
  settings: SettingsRow;
  profile: Profile;
  meta: Meta;
  feedback: StretchFeedback[];
  checkIns: CheckIn[];
  routines: StretchRoutine[];
  sessions: StretchSession[];
  custom: StretchExercise[];
  /** Muscle group keys of today's lift sessions. Empty or missing when there was no lift today. */
  liftGroups?: string[];
  /** Flagged stretch ids. Missing counts as none. */
  injured?: ReadonlySet<string>;
}

export interface Plan {
  region: SessionRegion;
  title: string;
  band: number;
  bandName: string;
  week: number;
  rows: RoutineRow[];
  /** True when the rows are the user's edit, not the suggested routine. */
  manual: boolean;
  warmupSec: number;
  totalSec: number;
  exercises: ExerciseLookup;
}

const POOLS = STRETCH_REGIONS.map((r) => r.pools);

/**
 * The region of each pooled seed stretch: the first region whose pools list it. Many stretches
 * sit in several pools, and they count only for that first region. Custom stretches have no
 * region and are never paired or counted as coverage.
 */
const REGION_OF = (() => {
  const map = new Map<string, number>();
  for (const r of STRETCH_REGIONS)
    for (const pool of r.pools) for (const id of pool) if (!map.has(id)) map.set(id, r.index);
  return map;
})();

/** Hold stretches that carry muscle groups, each with its level and its region. */
const PAIR_CANDIDATES: PairCandidate[] = seedStretches()
  .filter((s) => REGION_OF.has(s.id))
  .map((s) => ({ id: s.id, muscles: s.muscles, level: s.level, region: REGION_OF.get(s.id)! }));

/** True when a lift finished today and a stretch matches its muscles. Custom stretches are not paired. */
export const hasPairedLift = (ctx: StretchContext, today: string): boolean =>
  (ctx.liftGroups?.length ?? 0) > 0 && buildPlan(ctx, 'paired', today).rows.length > 0;

/** The name shown in logs for a stretch session. */
export function stretchSessionLabel(s: { quick?: boolean; paired?: boolean; region: number }): string {
  if (s.paired) return 'Matched to lift';
  return s.quick ? 'Quick full body' : STRETCH_REGIONS[s.region].title;
}

/** Seed stretches plus custom ones, in the shape the domain code needs. */
export function lookupFrom(custom: StretchExercise[]): ExerciseLookup {
  const out: ExerciseLookup = {};
  for (const s of seedStretches()) {
    out[s.id] = { name: s.name, kind: s.kind, secs: s.secs, sides: s.sides };
  }
  for (const c of custom) {
    out[c.id] = { name: c.name, kind: c.kind, secs: c.secs, sides: c.sides };
  }
  return out;
}

/** The current program week for stretching. Week 1 starts on the stretch start date. */
export function currentWeek(meta: Meta, today: string): number {
  const start = meta.stretchStartDate ?? meta.programStartDate ?? today;
  return Math.max(1, weekIndex(start, today));
}

/**
 * The band for a region in `week`. The latest check-in resets the baseline: its band is the
 * start and only feedback from later weeks counts.
 */
export function bandForRegion(
  ctx: StretchContext,
  region: number,
  week: number,
  today: string,
): number {
  return bandInWeek({
    region,
    profileBands: ctx.profile.bands,
    feedback: feedbackByWeek(ctx.feedback, region),
    checkIn: checkInOn(ctx.checkIns, today),
    startDate: ctx.meta.stretchStartDate ?? ctx.meta.programStartDate ?? today,
    week,
  });
}

/** The most recent region done in a normal session. Quick sessions do not count. */
export function lastRegion(sessions: StretchSession[]): number | undefined {
  const last = sessions
    .filter((s) => s.completed && !s.quick)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
    .at(-1);
  return last?.region;
}

/** Regions done in normal sessions, oldest first. Quick sessions and unfinished ones do not count. */
export function regionsDone(sessions: StretchSession[]): number[] {
  return sessions
    .filter((s) => s.completed && !s.quick)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
    .map((s) => s.region);
}

/**
 * The next region in the rotation: the 7 regions in order, each goal region twice. It follows
 * what was done, so a missed day never skips a region and a region picked by hand moves the
 * rotation on from there. Regions that a paired cool-down worked this week come later.
 */
export function todaysRegion(ctx: StretchContext, today: string = todayISO()): number {
  return nextUncovered(
    buildStretchQueue(ctx.profile.goalRegions),
    regionsDone(ctx.sessions),
    regionsCoveredByPairing(ctx, today),
  );
}

/** Regions that a paired cool-down already worked in the calendar week of `today`. */
export function regionsCoveredByPairing(ctx: StretchContext, today: string): Set<number> {
  const weekStart = ctx.settings.weekStart;
  const covered = new Set<number>();
  for (const s of ctx.sessions) {
    if (!s.paired || !s.completed || s.date > today) continue;
    if (!sameCalendarWeek(s.date, today, weekStart)) continue;
    for (const row of s.rows) {
      const region = REGION_OF.get(row.id);
      if (region !== undefined) covered.add(region);
    }
  }
  return covered;
}

/** The stored edit for a region, or undefined when the suggested routine applies. */
export function manualRoutine(
  ctx: StretchContext,
  region: number,
): StretchRoutine | undefined {
  const stored = ctx.routines.find((r) => r.region === region);
  return stored?.manual ? stored : undefined;
}

/** The suggested routine for a region, ignoring any edit. */
export function suggestedRows(
  ctx: StretchContext,
  region: number,
  today: string,
): RoutineRow[] {
  const week = currentWeek(ctx.meta, today);
  return generateRoutine({
    band: bandForRegion(ctx, region, week, today),
    minutes: ctx.profile.stretchMinutes,
    warmupSec: ctx.settings.stretchWarmupSec,
    pools: POOLS[region],
    exercises: lookupFrom(ctx.custom),
    injured: ctx.injured,
  });
}

export function buildPlan(
  ctx: StretchContext,
  region: SessionRegion,
  today: string,
): Plan {
  const week = currentWeek(ctx.meta, today);
  const exercises = lookupFrom(ctx.custom);
  const warmupSec = ctx.settings.stretchWarmupSec;

  if (region === 'paired') {
    const rows = generatePairedRoutine({
      groups: ctx.liftGroups ?? [],
      minutes: ctx.profile.stretchMinutes,
      warmupSec,
      candidates: PAIR_CANDIDATES,
      bandOf: (r) => bandForRegion(ctx, r, week, today),
      exercises,
      injured: ctx.injured,
    });
    return {
      region,
      title: 'Matched to today’s lift',
      band: 0,
      bandName: 'Cool-down',
      week,
      rows,
      manual: false,
      warmupSec,
      totalSec: totalSeconds(rows, warmupSec),
      exercises,
    };
  }

  if (region === 'quick') {
    const rows = generateQuickFullBody({
      pools: POOLS,
      bandOf: (r) => bandForRegion(ctx, r, week, today),
      exercises,
      injured: ctx.injured,
    });
    return {
      region,
      title: 'Quick full body',
      band: 0,
      bandName: 'Short holds',
      week,
      rows,
      manual: false,
      warmupSec,
      totalSec: totalSeconds(rows, warmupSec),
      exercises,
    };
  }

  const band = bandForRegion(ctx, region, week, today);
  const stored = manualRoutine(ctx, region);
  const rows = stored
    ? stored.rows.map((r) => ({ ...r }))
    : suggestedRows(ctx, region, today);
  return {
    region,
    title: STRETCH_REGIONS[region].title,
    band,
    bandName: BANDS[band],
    week,
    rows,
    manual: Boolean(stored),
    warmupSec,
    totalSec: totalSeconds(rows, warmupSec),
    exercises,
  };
}

export interface StretchDetails {
  id: string;
  name: string;
  target: string;
  kind: 'Hold' | 'Dynamic';
  cues: string[];
  feel: string;
  easy: string;
  avoid: string;
  /** Key for the pose picture. */
  pose: string;
  source: { label: string; url: string } | null;
  custom: boolean;
}

const SEED_BY_ID = new Map(seedStretches().map((s) => [s.id, s]));

/** Everything the cues sheet and the library show for one stretch. */
export function stretchDetails(
  id: string,
  custom: StretchExercise[],
): StretchDetails | undefined {
  const seed = SEED_BY_ID.get(id);
  if (seed) {
    const src = seed.source ? STRETCH_SOURCES[seed.source] : undefined;
    return {
      id,
      name: seed.name,
      target: seed.target,
      kind: seed.kind,
      cues: seed.cues,
      feel: seed.feel,
      easy: seed.easy,
      avoid: seed.avoid,
      pose: seed.pose,
      source: src ? { label: src[0], url: src[1] } : null,
      custom: false,
    };
  }
  const own = custom.find((c) => c.id === id);
  if (!own) return undefined;
  return {
    id,
    name: own.name,
    target: own.target,
    kind: own.kind,
    cues: own.cues,
    feel: own.feel,
    easy: own.easy,
    avoid: own.avoid,
    pose: own.pose,
    source: null,
    custom: true,
  };
}

/** Every stretch the user can pick: the 45 seed stretches, then custom ones. */
export function libraryItems(custom: StretchExercise[]): StretchDetails[] {
  const seed = seedStretches()
    .map((s) => stretchDetails(s.id, custom))
    .filter((d): d is StretchDetails => d !== undefined);
  const own = custom
    .map((c) => stretchDetails(c.id, custom))
    .filter((d): d is StretchDetails => d !== undefined);
  return [...seed, ...own];
}

/** Case-insensitive search over name and target. An empty query keeps everything. */
export function searchLibrary(items: StretchDetails[], query: string): StretchDetails[] {
  const q = query.trim().toLowerCase();
  if (!q) return items;
  return items.filter((i) => `${i.name} ${i.target}`.toLowerCase().includes(q));
}

/** Pose pictures a custom stretch can use. Each seed stretch has its own drawing. */
export const POSE_OPTIONS: { value: string; label: string }[] = [
  { value: 'custom', label: 'Plain standing figure' },
  ...seedStretches().map((s) => ({ value: s.pose, label: s.name })),
];
