import { weekIndex } from '../../domain/dates';
import { feedbackByWeek, levelFor } from '../../domain/stretch/bands';
import {
  generateQuickFullBody,
  generateRoutine,
  totalSeconds,
  type ExerciseLookup,
  type RoutineRow,
} from '../../domain/stretch/routine';
import type { SessionRegion } from '../../domain/stretch/session';
import { suggestRegion } from '../../domain/stretch/suggest';
import { BANDS, STRETCH_REGIONS, seedStretches } from '../../data/seed';
import type {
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
  routines: StretchRoutine[];
  sessions: StretchSession[];
  custom: StretchExercise[];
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

export function bandForRegion(ctx: StretchContext, region: number, week: number): number {
  const baseline = ctx.profile.bands[region] ?? 0;
  return levelFor(baseline, feedbackByWeek(ctx.feedback, region), week);
}

/** The most recent region done in a normal session. Quick sessions do not count. */
export function lastRegion(sessions: StretchSession[]): number | undefined {
  const last = sessions
    .filter((s) => s.completed && !s.quick)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
    .at(-1);
  return last?.region;
}

export function todaysRegion(ctx: StretchContext): number {
  return suggestRegion(lastRegion(ctx.sessions), ctx.profile.goalRegions);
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
    band: bandForRegion(ctx, region, week),
    minutes: ctx.profile.stretchMinutes,
    warmupSec: ctx.settings.stretchWarmupSec,
    pools: POOLS[region],
    exercises: lookupFrom(ctx.custom),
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

  if (region === 'quick') {
    const rows = generateQuickFullBody({
      pools: POOLS,
      bandOf: (r) => bandForRegion(ctx, r, week),
      exercises,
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

  const band = bandForRegion(ctx, region, week);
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
