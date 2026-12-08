import { completeOnboarding } from '../data/onboarding';
import {
  finishSession,
  getSessionSets,
  loadLiftData,
  setEffort,
  startSession,
  updateSet,
} from '../data/lift';
import {
  catalogOf,
  engineContext,
  liftWeek,
  progressById,
  suggestedFocus,
} from '../data/liftContext';
import { defaultDraft, type OnboardingDraft } from '../domain/onboarding';
import type { Focus } from '../domain/strength/picker';
import { prescribe, withWarmups } from '../domain/strength/prescription';

export type Effort = 'easy' | 'solid' | 'hard' | 'missed';

export async function onboard(over: Partial<OnboardingDraft> = {}) {
  await completeOnboarding({ ...defaultDraft(), ...over });
}

export interface BeginOptions {
  ids: string[];
  focus?: Focus;
  location?: 'gym' | 'home';
  today?: string;
}

/** Starts a session the way the start screen does: prescribe from stored state, add warm-ups. */
export async function beginSession(opts: BeginOptions) {
  const data = await loadLiftData();
  const today = opts.today ?? '2026-01-05';
  const week = liftWeek(data.meta, today, data.settings.weekStart);
  const ctx = { ...engineContext(data), week };
  const catalog = catalogOf(data.custom);
  const states = progressById(data.states);
  const items = opts.ids.map((id) => {
    const exercise = catalog.find((c) => c.id === id);
    if (!exercise) throw new Error(`No exercise ${id}`);
    return { exercise, prescription: prescribe(exercise, states[id], ctx) };
  });
  const withW = withWarmups(items, ctx);
  return startSession({
    focus: opts.focus ?? suggestedFocus(data.sessions),
    location: opts.location ?? 'gym',
    today,
    now: new Date(`${today}T09:00:00`),
    items: items.map((i, n) => ({ exercise: i.exercise, prescription: withW[n] })),
  });
}

export interface LogOptions {
  /** Reps for each regular set. Default: the target already in the row. */
  reps?: (kind: string, index: number, target: number) => number;
  /** Reps for the failure set. */
  failureReps?: number;
}

/** Marks every set done, as a user who did what was asked would. */
export async function doAllSets(
  sessionId: string,
  exerciseId: string,
  opts: LogOptions = {},
) {
  const rows = (await getSessionSets(sessionId)).filter(
    (r) => r.exerciseId === exerciseId,
  );
  let working = 0;
  for (const r of rows) {
    if (r.kind === 'warmup') {
      await updateSet(r.id, { done: true });
    } else if (r.kind === 'failure') {
      await updateSet(r.id, { done: true, reps: opts.failureReps ?? 12 });
    } else {
      const reps = opts.reps ? opts.reps(r.kind, working, r.reps) : r.reps;
      await updateSet(r.id, { done: true, reps });
      working++;
    }
  }
}

/** Does every set of the given exercises, rates them, and finishes the session. */
export async function completeSession(
  sessionId: string,
  efforts: Record<string, Effort>,
  opts: LogOptions = {},
  endAt?: Date,
) {
  for (const [id, effort] of Object.entries(efforts)) {
    await doAllSets(sessionId, id, opts);
    await setEffort(sessionId, id, effort);
  }
  await finishSession(sessionId, endAt);
}
