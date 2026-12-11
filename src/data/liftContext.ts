import { LIFT_QUEUE, nextInQueue } from '../domain/schedule/queue';
import { programWeek } from '../domain/strength/program';
import type { PickExercise, Focus } from '../domain/strength/picker';
import type { SetLog } from '../domain/strength/e1rm';
import type { EngineContext, ExerciseProgress } from '../domain/strength/types';
import { canonicalKg } from '../domain/units';
import { LADDERS, STRENGTH_EXERCISES } from './seed';
import {
  exerciseStateSchema,
  type ExerciseState,
  type Injury,
  type LiftSession,
  type LiftSet,
  type Meta,
  type Profile,
  type SettingsRow,
  type StrengthExercise,
} from './schemas';

/** Everything the lift screens read. */
export interface LiftData {
  settings: SettingsRow;
  profile: Profile;
  meta: Meta;
  states: ExerciseState[];
  sessions: LiftSession[];
  sets: LiftSet[];
  custom: StrengthExercise[];
  /** Injury flags. Missing counts as none. */
  injuries?: Injury[];
}

const asPick = (e: StrengthExercise): PickExercise => ({
  id: e.id,
  kind: e.kind,
  scheme: e.scheme,
  failureSetMode: e.failureSetMode,
  incrementClass: e.incrementClass,
  equipment: e.equipment,
  ladder: e.ladder,
  focus: e.focus,
  primaryMuscles: e.primaryMuscles,
  location: e.location,
  homeAlternatives: e.homeAlternatives,
});

/** Seed exercises plus the user's custom ones, in the shape the engine and picker take. */
export function catalogOf(custom: StrengthExercise[]): PickExercise[] {
  return remember('catalog', custom, () =>
    [...STRENGTH_EXERCISES, ...custom].map(asPick),
  );
}

// The catalog is rebuilt on every render of a busy screen. Keep the last one per custom list.
const cache = new Map<string, { key: string; value: unknown }>();
function remember<T>(name: string, custom: StrengthExercise[], make: () => T): T {
  const key = JSON.stringify(custom);
  const hit = cache.get(name);
  if (hit && hit.key === key) return hit.value as T;
  const value = make();
  cache.set(name, { key, value });
  return value;
}

/** Display details for an exercise: name, cues, muscles. */
export function detailsOf(custom: StrengthExercise[]): Record<string, StrengthExercise> {
  return remember('details', custom, () =>
    Object.fromEntries([...STRENGTH_EXERCISES, ...custom].map((e) => [e.id, e])),
  );
}

/**
 * True when a row holds real progress. A row made only to keep a note (before the first
 * finished session) has none, and the engine must see it as "no state yet".
 */
export const hasProgress = (row: ExerciseState) =>
  row.load !== undefined ||
  row.ladderLevel !== undefined ||
  row.bandLevel !== undefined ||
  row.phase !== undefined ||
  row.progress > 0 ||
  row.stallCount > 0;

/** A stored exerciseState row as the engine sees it. */
export function rowToProgress(row: ExerciseState): ExerciseProgress {
  return {
    unit: row.unit,
    load: row.load,
    lastWorkingLoad: row.lastWorkingLoad,
    phase: row.phase,
    stallCount: row.stallCount,
    lastIncreaseDate: row.lastIncreaseDate,
    ladderLevel: row.ladderLevel,
    // Bodyweight work keeps its target in `progress`. Load work leaves it 0.
    target: row.progress > 0 ? row.progress : undefined,
    bandLevel: row.bandLevel,
  };
}

/** The engine's progress as a row to store. The kg value is kept in step with the load. */
export function progressToRow(
  exerciseId: string,
  progress: ExerciseProgress,
  notes: string,
): ExerciseState {
  return exerciseStateSchema.parse({
    exerciseId,
    load: progress.load,
    unit: progress.unit,
    loadKg:
      progress.load !== undefined ? canonicalKg(progress.load, progress.unit) : undefined,
    progress: progress.target ?? 0,
    stallCount: progress.stallCount,
    lastIncreaseDate: progress.lastIncreaseDate,
    notes,
    ladderLevel: progress.ladderLevel,
    bandLevel: progress.bandLevel,
    phase: progress.phase,
    lastWorkingLoad: progress.lastWorkingLoad,
  });
}

export function progressById(states: ExerciseState[]): Record<string, ExerciseProgress> {
  return Object.fromEntries(
    states.filter(hasProgress).map((s) => [s.exerciseId, rowToProgress(s)]),
  );
}

const byStart = (a: LiftSession, b: LiftSession) =>
  a.startedAt.localeCompare(b.startedAt);

export const finishedSessions = (sessions: LiftSession[]) =>
  sessions.filter((s) => s.status === 'done').sort(byStart);

export const activeSession = (sessions: LiftSession[]) =>
  sessions.find((s) => s.status === 'active');

/** The latest date each exercise was done, from finished sessions. */
export function lastDoneByExercise(
  sessions: LiftSession[],
  sets: LiftSet[],
): Record<string, string> {
  const dateOf = new Map(finishedSessions(sessions).map((s) => [s.id, s.date]));
  const out: Record<string, string> = {};
  for (const set of sets) {
    const date = dateOf.get(set.sessionId);
    if (!date || !set.done || set.kind === 'warmup') continue;
    if (!out[set.exerciseId] || date > out[set.exerciseId]) out[set.exerciseId] = date;
  }
  return out;
}

/** Where the last finished session was. The start screen preselects it. */
export function lastLocation(sessions: LiftSession[]): 'gym' | 'home' | undefined {
  return finishedSessions(sessions).at(-1)?.location;
}

/** The focus of each finished session, oldest first. */
export function focusesDone(sessions: LiftSession[]): Focus[] {
  return finishedSessions(sessions).map((s) => s.focus);
}

/** The focus the rotation suggests next. */
export function suggestedFocus(sessions: LiftSession[]): Focus {
  return nextInQueue(LIFT_QUEUE, focusesDone(sessions));
}

/** The program week for a date. Before any session it is week 1, starting today. */
export function liftWeek(
  meta: Meta,
  today: string,
  weekStart: 'monday' | 'sunday',
): number {
  return Math.max(1, programWeek(meta.liftStartDate ?? today, today, weekStart));
}

/** The settings the rules need. */
export function engineContext(
  data: Pick<LiftData, 'settings' | 'profile'>,
): EngineContext {
  const { settings, profile } = data;
  return {
    program: settings.program,
    increments: settings.increments,
    unit: settings.units,
    weekStart: settings.weekStart,
    bar: settings.bar,
    ladders: LADDERS,
    equipment: {
      unit: profile.equipment.unit,
      dumbbellStep: profile.equipment.dumbbellStep,
    },
  };
}

/**
 * Every set from finished sessions as records, with the ladder level taken from the plan. Pass
 * `before` (a session start time) to keep only sessions that started earlier, which is what
 * a session summary compares against.
 */
export function setHistory(
  sessions: LiftSession[],
  sets: LiftSet[],
  before?: string,
): SetLog[] {
  const info = new Map(
    finishedSessions(sessions)
      .filter((s) => before === undefined || s.startedAt < before)
      .map((s) => [s.id, s]),
  );
  const out: SetLog[] = [];
  for (const set of sets) {
    const session = info.get(set.sessionId);
    if (!session) continue;
    const plan = session.exercises.find((e) => e.exerciseId === set.exerciseId)?.plan;
    out.push({
      exerciseId: set.exerciseId,
      kind: set.kind,
      reps: set.reps,
      loadKg: set.loadKg,
      done: set.done,
      date: session.date,
      ladderLevel: plan?.scheme === 'ladder' ? plan.ladderLevel : undefined,
    });
  }
  return out;
}
