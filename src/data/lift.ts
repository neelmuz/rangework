import { BODYWEIGHT } from '../config/program';
import { todayISO } from '../domain/dates';
import { loadAllSets } from './compact';
import { countsAsWork, detectPRs, type PR, type SetLog } from '../domain/strength/e1rm';
import type { PickExercise, Focus } from '../domain/strength/picker';
import {
  prescribe,
  withWarmups,
  type Prescription,
} from '../domain/strength/prescription';
import { progressExercise } from '../domain/strength/progression';
import { restartProgress } from '../domain/strength/restart';
import { countWorkSets, secondsBetween, volumeKg } from '../domain/strength/summary';
import type { WarmupSet } from '../domain/strength/warmup';
import { canonicalKg } from '../domain/units';
import { db } from './db';
import {
  catalogOf,
  engineContext,
  liftWeek,
  progressToRow,
  hasProgress,
  rowToProgress,
  setHistory,
  type LiftData,
} from './liftContext';
import { getMeta, getProfile, getSettings } from './repos';
import { LADDERS } from './seed';
import {
  SCHEMA_VERSION,
  exerciseStateSchema,
  liftSessionSchema,
  liftSetSchema,
  metaSchema,
  type LiftSession,
  type LiftSet,
  type SessionPlan,
} from './schemas';

// Writes and reads for lift sessions. A session is stored from the moment it starts, so
// closing the app mid-session loses nothing.

export const WARMUP_REST_SECS = 45;

type Effort = 'easy' | 'solid' | 'hard' | 'missed';
type SetKind = 'warmup' | 'working' | 'failure';

/** Thrown by finishSession when an exercise with sets done has no effort rating. */
export class FinishError extends Error {
  readonly missing: string[];
  constructor(missing: string[]) {
    super('Rate every exercise you did before finishing.');
    this.name = 'FinishError';
    this.missing = missing;
  }
}

let counter = 0;
const rand = (n: number) =>
  Math.random()
    .toString(36)
    .slice(2, 2 + n)
    .padEnd(n, '0');
const newSetId = () =>
  `set-${Date.now().toString(36)}-${(counter++).toString(36)}-${rand(4)}`;
const KIND_RANK: Record<SetKind, number> = { warmup: 0, working: 1, failure: 2 };

export async function loadLiftData(): Promise<LiftData> {
  const [settings, profile, meta, states, sessions, sets, custom, injuries] = await Promise.all([
    getSettings(),
    getProfile(),
    getMeta(),
    db.exerciseState.toArray(),
    db.liftSessions.toArray(),
    loadAllSets(),
    db.strengthExercises.toArray(),
    db.injuries.toArray(),
  ]);
  return { settings, profile, meta, states, sessions, sets, custom, injuries };
}

/**
 * What the session screen reads: one session and its sets, not the whole history. A write on this
 * screen then re-reads a few rows, however many sessions were logged before.
 */
export async function loadSessionData(
  id: string,
): Promise<{ data: LiftData; sets: LiftSet[] }> {
  const [settings, profile, meta, found, sets, custom, injuries] = await Promise.all([
    getSettings(),
    getProfile(),
    getMeta(),
    db.liftSessions.get(id).then(async (session) => ({
      session,
      states: (
        await db.exerciseState.bulkGet(
          (session?.exercises ?? []).map((e) => e.exerciseId),
        )
      ).filter((r): r is NonNullable<typeof r> => r !== undefined),
    })),
    getSessionSets(id),
    db.strengthExercises.toArray(),
    db.injuries.toArray(),
  ]);
  const { session, states } = found;
  return {
    data: {
      settings,
      profile,
      meta,
      states,
      sessions: session ? [session] : [],
      sets: [],
      custom,
      injuries,
    },
    sets,
  };
}

export async function getActiveSession(): Promise<LiftSession | undefined> {
  return db.liftSessions.where('status').equals('active').first();
}

export async function getSessionSets(sessionId: string): Promise<LiftSet[]> {
  const rows = await db.liftSets.where('sessionId').equals(sessionId).toArray();
  return rows.sort((a, b) => a.order - b.order);
}

function planFrom(p: Prescription): SessionPlan {
  return {
    phase: p.phase,
    week: p.week,
    scheme: p.scheme,
    sets: p.sets,
    targetSets: p.targetSets,
    reps: p.reps,
    measure: p.measure,
    unit: p.unit,
    load: p.load,
    bandLevel: p.bandLevel,
    ladderLevel: p.ladderLevel,
    restSec: p.restSec,
    failureMode: p.failureSet?.mode,
    failureExtra: p.failureSet?.extra,
    needsStart: p.needsStart,
  };
}

/** The load a set row starts with. Only load work has one. */
const rowLoad = (plan: SessionPlan) => (plan.scheme === 'load' ? (plan.load ?? 0) : 0);

function buildRows(
  sessionId: string,
  exerciseId: string,
  plan: SessionPlan,
  warmups: ReadonlyArray<WarmupSet>,
): LiftSet[] {
  const rows: LiftSet[] = [];
  const add = (kind: SetKind, reps: number, load: number) =>
    rows.push({
      id: newSetId(),
      sessionId,
      exerciseId,
      order: rows.length,
      kind,
      reps,
      load,
      unit: plan.unit,
      loadKg: canonicalKg(load, plan.unit),
      done: false,
    });

  if (plan.scheme === 'load') for (const w of warmups) add('warmup', w.reps, w.load);
  // On a bodyweight failure week the last of the sets is the max-reps set.
  const lastIsFailure = plan.failureMode !== undefined && plan.failureExtra === false;
  const working = lastIsFailure ? plan.sets - 1 : plan.sets;
  for (let i = 0; i < working; i++) add('working', plan.reps, rowLoad(plan));
  if (plan.failureMode !== undefined) add('failure', 0, rowLoad(plan));
  return rows.map((r) => liftSetSchema.parse(r));
}

export interface StartItem {
  exercise: Pick<PickExercise, 'id'>;
  prescription: Prescription;
}

export interface StartInput {
  focus: Focus;
  location: 'gym' | 'home';
  items: StartItem[];
  /** Today as YYYY-MM-DD. */
  today: string;
  now?: Date;
}

/**
 * Starts a session: one session row and one set row for every prescribed set (warm-up, working
 * and failure), none done yet. The first lift session also sets `meta.liftStartDate`. Only one
 * session can be active at a time.
 */
export async function startSession(input: StartInput): Promise<LiftSession> {
  if (input.items.length === 0) throw new Error('Pick at least one exercise.');
  const now = input.now ?? new Date();
  const sessionId = `lift-${String(now.getTime()).padStart(14, '0')}-${rand(4)}`;

  const exercises = input.items.map((i) => ({
    exerciseId: i.exercise.id,
    plan: planFrom(i.prescription),
  }));
  const session = liftSessionSchema.parse({
    id: sessionId,
    date: input.today,
    location: input.location,
    focus: input.focus,
    startedAt: now.toISOString(),
    status: 'active',
    exercises,
  });
  const rows = input.items.flatMap((i, n) =>
    buildRows(sessionId, i.exercise.id, exercises[n].plan, i.prescription.warmupSets),
  );

  await db.transaction('rw', db.liftSessions, db.liftSets, db.meta, async () => {
    if ((await db.liftSessions.where('status').equals('active').count()) > 0) {
      throw new Error('A session is already in progress.');
    }
    await db.liftSessions.put(session);
    await db.liftSets.bulkPut(rows);
    const meta = (await db.meta.get('app')) ?? {
      id: 'app' as const,
      schemaVersion: SCHEMA_VERSION,
    };
    if (!meta.liftStartDate) {
      await db.meta.put(metaSchema.parse({ ...meta, liftStartDate: input.today }));
    }
  });
  return session;
}

/**
 * Swaps one exercise of an active session for another, at the same place in the list, when
 * a machine is taken. The new exercise gets its own prescription from its saved state. Only an
 * exercise with no done sets can be swapped. Other exercises and their sets are untouched.
 */
export async function swapSessionExercise(
  sessionId: string,
  fromId: string,
  toId: string,
  today: string = todayISO(),
): Promise<LiftSession> {
  const [settings, profile, meta, custom, state] = await Promise.all([
    getSettings(),
    getProfile(),
    getMeta(),
    db.strengthExercises.toArray(),
    db.exerciseState.get(toId),
  ]);
  const exercise = catalogOf(custom).find((c) => c.id === toId);
  if (!exercise) throw new Error('That exercise is not in the catalog.');
  const ctx = {
    ...engineContext({ settings, profile }),
    week: liftWeek(meta, today, settings.weekStart),
  };
  const progress = state && hasProgress(state) ? rowToProgress(state) : undefined;
  const [prescription] = withWarmups(
    [{ exercise, prescription: prescribe(exercise, progress, ctx) }],
    ctx,
  );
  const plan = planFrom(prescription);

  return db.transaction('rw', db.liftSessions, db.liftSets, async () => {
    const session = await db.liftSessions.get(sessionId);
    if (!session || session.status !== 'active')
      throw new Error('That session is not in progress.');
    if (!session.exercises.some((e) => e.exerciseId === fromId))
      throw new Error('That exercise is not in this session.');
    if (session.exercises.some((e) => e.exerciseId === toId))
      throw new Error('That exercise is already in this session.');
    const old = (await db.liftSets.where('sessionId').equals(sessionId).toArray()).filter(
      (r) => r.exerciseId === fromId,
    );
    if (old.some((r) => r.done))
      throw new Error('This exercise has done sets, so it cannot be swapped.');
    const next = liftSessionSchema.parse({
      ...session,
      exercises: session.exercises.map((e) =>
        e.exerciseId === fromId ? { exerciseId: toId, plan } : e,
      ),
    });
    await db.liftSets.bulkDelete(old.map((r) => r.id));
    await db.liftSets.bulkPut(buildRows(sessionId, toId, plan, prescription.warmupSets));
    await db.liftSessions.put(next);
    return next;
  });
}

export interface SetPatch {
  reps?: number;
  load?: number;
  done?: boolean;
}

/** Changes a set. The kg value follows the load. */
export async function updateSet(id: string, patch: SetPatch): Promise<LiftSet> {
  return db.transaction('rw', db.liftSets, async () => {
    const row = await db.liftSets.get(id);
    if (!row) throw new Error('That set is not in this session.');
    const next = { ...row, ...patch };
    if (patch.load !== undefined) next.loadKg = canonicalKg(next.load, next.unit);
    const parsed = liftSetSchema.parse(next);
    await db.liftSets.put(parsed);
    return parsed;
  });
}

export interface SetDelta {
  reps?: number;
  load?: number;
}

/**
 * Moves reps or load up or down by an amount, on the stored value, so two quick taps on a
 * stepper both count. Neither goes below 0. A load is tidied to 4 decimals.
 */
export async function adjustSet(id: string, delta: SetDelta): Promise<LiftSet> {
  return db.transaction('rw', db.liftSets, async () => {
    const row = await db.liftSets.get(id);
    if (!row) throw new Error('That set is not in this session.');
    const next = { ...row };
    if (delta.reps !== undefined)
      next.reps = Math.max(0, Math.round(row.reps + delta.reps));
    if (delta.load !== undefined) {
      next.load = Math.max(0, Number((row.load + delta.load).toFixed(4)));
      next.loadKg = canonicalKg(next.load, next.unit);
    }
    const parsed = liftSetSchema.parse(next);
    await db.liftSets.put(parsed);
    return parsed;
  });
}

/** Puts an exercise's sets in order (warm-ups, working sets, failure set) and numbers them 0 and up. */
async function resequence(rows: LiftSet[]) {
  const sorted = [...rows].sort(
    (x, y) => KIND_RANK[x.kind] - KIND_RANK[y.kind] || x.order - y.order,
  );
  sorted.forEach((r, i) => (r.order = i));
  await db.liftSets.bulkPut(sorted);
}

/**
 * Adds a set to an exercise, copying the last working set. A working set goes before the
 * failure set. A warm-up set goes after the other warm-ups.
 */
export async function addSet(
  sessionId: string,
  exerciseId: string,
  kind: 'working' | 'warmup' = 'working',
): Promise<LiftSet> {
  return db.transaction('rw', db.liftSets, async () => {
    const mine = (await db.liftSets.where('sessionId').equals(sessionId).toArray())
      .filter((r) => r.exerciseId === exerciseId)
      .sort((a, b) => a.order - b.order);
    const template =
      [...mine].reverse().find((r) => r.kind === 'working') ?? mine[mine.length - 1];
    if (!template) throw new Error('That exercise is not in this session.');
    const row = liftSetSchema.parse({
      id: newSetId(),
      sessionId,
      exerciseId,
      order: 0,
      kind,
      reps: kind === 'warmup' ? 5 : template.reps,
      load: template.load,
      unit: template.unit,
      loadKg: template.loadKg,
      done: false,
    });
    await resequence([...mine, { ...row, order: 1000 }]);
    return (await db.liftSets.get(row.id))!;
  });
}

export async function removeSet(id: string): Promise<void> {
  await db.transaction('rw', db.liftSets, async () => {
    const row = await db.liftSets.get(id);
    if (!row) return;
    await db.liftSets.delete(id);
    const rest = (
      await db.liftSets.where('sessionId').equals(row.sessionId).toArray()
    ).filter((r) => r.exerciseId === row.exerciseId);
    await resequence(rest);
  });
}

async function updateExercise(
  sessionId: string,
  exerciseId: string,
  change: (e: LiftSession['exercises'][number]) => LiftSession['exercises'][number],
) {
  await db.transaction('rw', db.liftSessions, async () => {
    const session = await db.liftSessions.get(sessionId);
    if (!session) throw new Error('That session does not exist.');
    const exercises = session.exercises.map((e) =>
      e.exerciseId === exerciseId ? change(e) : e,
    );
    await db.liftSessions.put(liftSessionSchema.parse({ ...session, exercises }));
  });
}

/** The effort rating for an exercise. Pass undefined to clear it. */
export async function setEffort(
  sessionId: string,
  exerciseId: string,
  effort: Effort | undefined,
): Promise<void> {
  await updateExercise(sessionId, exerciseId, (e) => ({ ...e, effort }));
}

/**
 * Sets the working load of an exercise (the starting load, or a change of mind). It goes to
 * every set that is not done yet, except warm-ups.
 */
export async function setExerciseLoad(
  sessionId: string,
  exerciseId: string,
  load: number,
): Promise<void> {
  await db.transaction('rw', db.liftSessions, db.liftSets, async () => {
    const rows = (
      await db.liftSets.where('sessionId').equals(sessionId).toArray()
    ).filter((r) => r.exerciseId === exerciseId && r.kind !== 'warmup' && !r.done);
    await db.liftSets.bulkPut(
      rows.map((r) =>
        liftSetSchema.parse({ ...r, load, loadKg: canonicalKg(load, r.unit) }),
      ),
    );
    await updateExercise(sessionId, exerciseId, (e) =>
      e.plan ? { ...e, plan: { ...e.plan, load } } : e,
    );
  });
}

/**
 * Sets the band level, or the ladder level (which also restarts the target at 5 reps or 10 s
 * for a hold, and updates the sets not yet done).
 */
export async function setExerciseLevel(
  sessionId: string,
  exerciseId: string,
  level: { bandLevel?: number; ladderLevel?: number },
): Promise<void> {
  await db.transaction(
    'rw',
    db.liftSessions,
    db.liftSets,
    db.strengthExercises,
    async () => {
      const session = await db.liftSessions.get(sessionId);
      const plan = session?.exercises.find((e) => e.exerciseId === exerciseId)?.plan;
      if (!session || !plan) throw new Error('That exercise is not in this session.');

      const next: SessionPlan = { ...plan, ...level };
      if (level.ladderLevel !== undefined) {
        const custom = await db.strengthExercises.toArray();
        const key = catalogOf(custom).find((c) => c.id === exerciseId)?.ladder;
        const measure =
          (key && LADDERS[key]?.find((l) => l.level === level.ladderLevel)?.measure) ===
          'hold'
            ? 'hold'
            : 'reps';
        next.measure = measure;
        next.reps = measure === 'hold' ? BODYWEIGHT.startHoldSecs : BODYWEIGHT.startReps;
        const rows = (
          await db.liftSets.where('sessionId').equals(sessionId).toArray()
        ).filter((r) => r.exerciseId === exerciseId && r.kind === 'working' && !r.done);
        await db.liftSets.bulkPut(rows.map((r) => ({ ...r, reps: next.reps })));
      }
      await updateExercise(sessionId, exerciseId, (e) => ({ ...e, plan: next }));
    },
  );
}

/** The note kept for an exercise between sessions, such as a machine seat height. */
export async function saveNote(
  exerciseId: string,
  note: string,
  unit: 'kg' | 'lb',
): Promise<void> {
  await db.transaction('rw', db.exerciseState, async () => {
    const row = await db.exerciseState.get(exerciseId);
    const next = exerciseStateSchema.parse(
      row
        ? { ...row, notes: note }
        : { exerciseId, unit, progress: 0, stallCount: 0, notes: note },
    );
    await db.exerciseState.put(next);
  });
}

/**
 * Deletes a finished session and its sets. When it is the latest finished session for an
 * exercise and it kept the state from before, that exercise goes back to its earlier weight and
 * level. Notes stay as they are now. Sessions finished before this was kept only lose their log.
 * Returns the exercises that were put back.
 */
export async function deleteLiftSession(
  sessionId: string,
): Promise<{ restored: string[] }> {
  return db.transaction(
    'rw',
    db.liftSessions,
    db.liftSets,
    db.liftSummaries,
    db.exerciseState,
    db.meta,
    async () => {
      const session = await db.liftSessions.get(sessionId);
      if (!session) throw new Error('That session does not exist.');
      const others = (
        await db.liftSessions.where('status').equals('done').toArray()
      ).filter((s) => s.id !== sessionId);
      const restored: string[] = [];
      if (session.status === 'done') {
        for (const { exerciseId, row } of session.stateBefore ?? []) {
          const later = others.some(
            (s) =>
              s.startedAt > session.startedAt &&
              s.exercises.some((e) => e.exerciseId === exerciseId) &&
              // A later session that kept no earlier state may have changed this exercise.
              (s.stateBefore === undefined ||
                s.stateBefore.some((b) => b.exerciseId === exerciseId)),
          );
          if (later) continue;
          const now = await db.exerciseState.get(exerciseId);
          const notes = now?.notes ?? row?.notes ?? '';
          if (row) {
            await db.exerciseState.put(exerciseStateSchema.parse({ ...row, notes }));
          } else if (notes) {
            // Only the note is left: a row with no progress, which the engine reads as "no state".
            await db.exerciseState.put(
              exerciseStateSchema.parse({
                exerciseId,
                unit: now?.unit ?? 'lb',
                progress: 0,
                stallCount: 0,
                notes,
              }),
            );
          } else {
            await db.exerciseState.delete(exerciseId);
          }
          restored.push(exerciseId);
        }
      }
      await db.liftSets.where('sessionId').equals(sessionId).delete();
      await db.liftSummaries.where('sessionId').equals(sessionId).delete();
      await db.liftSessions.delete(sessionId);
      const meta = await db.meta.get('app');
      if (others.length === 0 && meta?.liftStartDate) {
        await db.meta.put(metaSchema.parse({ ...meta, liftStartDate: undefined }));
      }
      return { restored };
    },
  );
}

export async function discardSession(sessionId: string): Promise<void> {
  await db.transaction('rw', db.liftSessions, db.liftSets, db.meta, async () => {
    await db.liftSets.where('sessionId').equals(sessionId).delete();
    await db.liftSessions.delete(sessionId);
    // With no finished session left, the program has not started. Forget the start date so
    // a later first session starts at week 1.
    const finished = await db.liftSessions.where('status').equals('done').count();
    const meta = await db.meta.get('app');
    if (finished === 0 && meta?.liftStartDate) {
      await db.meta.put(metaSchema.parse({ ...meta, liftStartDate: undefined }));
    }
  });
}

/**
 * Flips a set between done and not done, inside one transaction, so two quick taps cannot
 * both write "done". Returns the stored set.
 */
export async function toggleDone(id: string): Promise<LiftSet> {
  return db.transaction('rw', db.liftSets, async () => {
    const row = await db.liftSets.get(id);
    if (!row) throw new Error('That set is not in this session.');
    const next = liftSetSchema.parse({ ...row, done: !row.done });
    await db.liftSets.put(next);
    return next;
  });
}

/**
 * Finishes a session: judges each exercise by its plan and sets, stores the new exercise state
 * (so the next prescription changes), and marks the session done. An exercise with no done
 * working set is left alone. An exercise with sets done and no effort rating stops the finish.
 * The working load is the load of the first done working set, since the user may change it.
 */
export async function finishSession(
  sessionId: string,
  now: Date = new Date(),
): Promise<void> {
  await db.transaction(
    'rw',
    [
      db.liftSessions,
      db.liftSets,
      db.exerciseState,
      db.strengthExercises,
      db.meta,
      db.settings,
      db.profile,
    ],
    async () => {
      const session = await db.liftSessions.get(sessionId);
      if (!session) throw new Error('That session does not exist.');
      if (session.status !== 'active')
        throw new Error('This session is already finished.');

      const sets = await getSessionSets(sessionId);
      const missing = session.exercises
        .filter(
          (e) =>
            !e.effort &&
            sets.some((s) => s.exerciseId === e.exerciseId && countsAsWork(s)),
        )
        .map((e) => e.exerciseId);
      if (missing.length > 0) throw new FinishError(missing);

      const [settings, profile, custom, stateRows] = await Promise.all([
        getSettings(),
        getProfile(),
        db.strengthExercises.toArray(),
        db.exerciseState.toArray(),
      ]);
      const catalog = catalogOf(custom);
      const states = new Map(stateRows.map((r) => [r.exerciseId, r]));
      const base = engineContext({ settings, profile });

      const stateBefore: NonNullable<LiftSession['stateBefore']> = [];
      for (const entry of session.exercises) {
        const plan = entry.plan;
        const exercise = catalog.find((c) => c.id === entry.exerciseId);
        if (!plan || !exercise || !entry.effort) continue;
        const mine = sets.filter((s) => s.exerciseId === entry.exerciseId);
        const working = mine.filter((s) => s.kind === 'working' && s.done);
        if (working.length === 0) continue;

        const used = plan.scheme === 'load' ? working[0].load : undefined;
        const previous = states.get(entry.exerciseId);
        const next = progressExercise(
          exercise,
          previous && hasProgress(previous) ? rowToProgress(previous) : undefined,
          {
            date: session.date,
            load: used,
            bandLevel: plan.bandLevel,
            ladderLevel: plan.ladderLevel,
            targetReps: plan.reps,
            targetSets: plan.targetSets,
            sets: mine.map((s) => ({ reps: s.reps, kind: s.kind, done: s.done })),
            effort: entry.effort,
          },
          { ...base, unit: plan.unit, week: plan.week },
        );
        stateBefore.push({ exerciseId: entry.exerciseId, row: previous ?? null });
        await db.exerciseState.put(
          progressToRow(entry.exerciseId, next, previous?.notes ?? ''),
        );
      }

      await db.liftSessions.put(
        liftSessionSchema.parse({
          ...session,
          status: 'done',
          endedAt: now.toISOString(),
          stateBefore,
        }),
      );
    },
  );
}

export interface SessionSummary {
  session: LiftSession;
  durationSec: number;
  workSets: number;
  volumeKg: number;
  prs: PR[];
  /** What each exercise asks for next time, from its saved state. */
  next: { exerciseId: string; prescription: Prescription }[];
}

/**
 * The numbers for a finished session. Records are checked against sessions that started
 * before it, so an old summary does not change when newer sessions are logged.
 */
export async function loadSummary(
  sessionId: string,
  today: string = todayISO(),
): Promise<SessionSummary | undefined> {
  const data = await loadLiftData();
  const session = data.sessions.find((s) => s.id === sessionId);
  if (!session) return undefined;

  const mine = data.sets.filter((s) => s.sessionId === sessionId);
  const logs: SetLog[] = mine.map((s) => ({
    exerciseId: s.exerciseId,
    kind: s.kind,
    reps: s.reps,
    loadKg: s.loadKg,
    done: s.done,
    date: session.date,
    ladderLevel:
      session.exercises.find((e) => e.exerciseId === s.exerciseId)?.plan?.scheme ===
      'ladder'
        ? session.exercises.find((e) => e.exerciseId === s.exerciseId)?.plan?.ladderLevel
        : undefined,
  }));
  const prs = detectPRs(setHistory(data.sessions, data.sets, session.startedAt), logs);

  const catalog = catalogOf(data.custom);
  const ctx = engineContext(data);
  const week = liftWeek(data.meta, today, data.settings.weekStart);
  const states = new Map(data.states.map((r) => [r.exerciseId, r]));
  const next = session.exercises.flatMap((e) => {
    const exercise = catalog.find((c) => c.id === e.exerciseId);
    const state = states.get(e.exerciseId);
    if (
      !exercise ||
      !state ||
      !hasProgress(state) ||
      !mine.some((s) => s.exerciseId === e.exerciseId && countsAsWork(s))
    ) {
      return [];
    }
    return [
      {
        exerciseId: e.exerciseId,
        prescription: prescribe(exercise, rowToProgress(state), { ...ctx, week }),
      },
    ];
  });

  return {
    session,
    durationSec: session.endedAt ? secondsBetween(session.startedAt, session.endedAt) : 0,
    workSets: countWorkSets(mine),
    volumeKg: volumeKg(mine),
    prs,
    next,
  };
}

/**
 * Starts a new program cycle today: program week 1, phase 1. Each exercise keeps its current
 * load as the new baseline. Sessions, sets and records stay. Not allowed mid-session.
 */
export async function restartProgram(today: string = todayISO()): Promise<void> {
  await db.transaction('rw', db.liftSessions, db.exerciseState, db.meta, async () => {
    if ((await db.liftSessions.where('status').equals('active').count()) > 0) {
      throw new Error('Finish or discard the session in progress first.');
    }
    const meta = (await db.meta.get('app')) ?? {
      id: 'app' as const,
      schemaVersion: SCHEMA_VERSION,
    };
    await db.meta.put(metaSchema.parse({ ...meta, liftStartDate: today }));
    const rows = await db.exerciseState.toArray();
    await db.exerciseState.bulkPut(
      rows.map((r) => exerciseStateSchema.parse(restartProgress(r))),
    );
  });
}
