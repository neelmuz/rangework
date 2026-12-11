import { beginSession, completeSession, doAllSets, onboard } from '../test/liftHelpers';
import { db } from './db';
import {
  FinishError,
  addSet,
  adjustSet,
  deleteLiftSession,
  discardSession,
  finishSession,
  getActiveSession,
  getSessionSets,
  loadLiftData,
  loadSummary,
  removeSet,
  saveNote,
  setEffort,
  setExerciseLevel,
  setExerciseLoad,
  startSession,
  toggleDone,
  updateSet,
} from './lift';
import { applyImport, exportBackup, parseBackup } from './backup';
import { hasProgress, progressById, rowToProgress } from './liftContext';
import { getMeta, setMeta } from './repos';
import { exerciseStateSchema } from './schemas';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  await onboard();
});

const kinds = async (sessionId: string, exerciseId: string) =>
  (await getSessionSets(sessionId))
    .filter((r) => r.exerciseId === exerciseId)
    .map((r) => r.kind);

/** An exercise state in phase 3, as if the program had been running for weeks. */
async function seedState(
  exerciseId: string,
  over: Partial<Parameters<typeof exerciseStateSchema.parse>[0]> = {},
) {
  await db.exerciseState.put(
    exerciseStateSchema.parse({
      exerciseId,
      unit: 'lb',
      load: 100,
      loadKg: 45.36,
      progress: 0,
      stallCount: 0,
      notes: '',
      phase: 1,
      lastWorkingLoad: 95,
      ...over,
    }),
  );
}

describe('starting a session', () => {
  it('stores the session and one row for every prescribed set, none done', async () => {
    const session = await beginSession({ ids: ['chest_press', 'triceps_pushdown'] });
    expect(session).toMatchObject({
      status: 'active',
      focus: 'push',
      location: 'gym',
      date: '2026-01-05',
    });
    expect(await getActiveSession()).toMatchObject({ id: session.id });

    const sets = await getSessionSets(session.id);
    expect(sets.filter((s) => s.exerciseId === 'chest_press')).toHaveLength(5);
    expect(sets.filter((s) => s.exerciseId === 'triceps_pushdown')).toHaveLength(5);
    expect(sets.every((s) => !s.done && s.kind === 'working')).toBe(true);
    // Week 1: 5 x 10, and there is no load yet because the user has not picked one.
    expect(sets.every((s) => s.reps === 10 && s.load === 0 && s.loadKg === 0)).toBe(true);
    expect(session.exercises[0].plan).toMatchObject({
      phase: 1,
      week: 1,
      scheme: 'load',
      sets: 5,
      targetSets: 5,
      reps: 10,
      needsStart: true,
      restSec: 90,
    });
  });

  it('sets the lift start date on the first session only', async () => {
    expect((await getMeta()).liftStartDate).toBeUndefined();
    const first = await beginSession({ ids: ['chest_press'], today: '2026-01-07' });
    expect((await getMeta()).liftStartDate).toBe('2026-01-07');
    await setExerciseLoad(first.id, 'chest_press', 100);
    await completeSession(first.id, { chest_press: 'solid' });
    await beginSession({ ids: ['chest_press'], today: '2026-01-14' });
    expect((await getMeta()).liftStartDate).toBe('2026-01-07');
  });

  it('adds the failure set on a failure week, after the working sets', async () => {
    await setMeta({ liftStartDate: '2026-01-05' });
    const week2 = await beginSession({ ids: ['chest_press'], today: '2026-01-12' });
    expect(await kinds(week2.id, 'chest_press')).toEqual([
      'working',
      'working',
      'working',
      'working',
      'working',
      'failure',
    ]);
    const plan = week2.exercises[0].plan!;
    expect(plan).toMatchObject({ week: 2, failureMode: 'failure', failureExtra: true });
    const fail = (await getSessionSets(week2.id)).at(-1)!;
    expect(fail.reps).toBe(0);
  });

  it('uses the technical failure mode for a squat', async () => {
    await setMeta({ liftStartDate: '2026-01-05' });
    const s = await beginSession({ ids: ['squat'], today: '2026-01-12', focus: 'legs' });
    expect(s.exercises[0].plan?.failureMode).toBe('technical');
  });

  it('makes the last bodyweight set the max-reps set on a failure week', async () => {
    await setMeta({ liftStartDate: '2026-01-05' });
    const s = await beginSession({
      ids: ['rr_pushup'],
      today: '2026-01-12',
      location: 'home',
    });
    expect(await kinds(s.id, 'rr_pushup')).toEqual(['working', 'working', 'failure']);
    expect(s.exercises[0].plan).toMatchObject({
      sets: 3,
      targetSets: 2,
      failureExtra: false,
      failureMode: 'max_good_form',
    });
  });

  it('stores bodyweight and band sets with load 0 and the level in the plan', async () => {
    const s = await beginSession({ ids: ['rr_pushup', 'band_curl'], location: 'home' });
    const sets = await getSessionSets(s.id);
    expect(sets.every((r) => r.load === 0 && r.loadKg === 0)).toBe(true);
    expect(s.exercises[0].plan).toMatchObject({
      scheme: 'ladder',
      ladderLevel: 1,
      reps: 5,
    });
    expect(s.exercises[1].plan).toMatchObject({ scheme: 'band_level', bandLevel: 0 });
  });

  it('puts the phase 3 ramp before the working sets of the first compound only', async () => {
    await setMeta({ liftStartDate: '2026-01-05' });
    await seedState('squat', {
      load: 225,
      phase: 3,
      lastWorkingLoad: 215,
      loadKg: 102.06,
    });
    await seedState('leg_press', {
      load: 300,
      phase: 3,
      lastWorkingLoad: 290,
      loadKg: 136.08,
    });
    const s = await beginSession({
      ids: ['squat', 'leg_press'],
      today: '2026-02-09',
      focus: 'legs',
    });
    const squat = (await getSessionSets(s.id)).filter((r) => r.exerciseId === 'squat');
    expect(squat.map((r) => [r.kind, r.load, r.reps]).slice(0, 5)).toEqual([
      ['warmup', 45, 8],
      ['warmup', 110, 5],
      ['warmup', 160, 3],
      ['warmup', 190, 1],
      ['working', 225, 5],
    ]);
    // Week 6 is a failure week.
    expect(squat.map((r) => r.kind).slice(-2)).toEqual(['working', 'failure']);
    expect(squat.map((r) => r.order)).toEqual(squat.map((_, i) => i));
    expect((await kinds(s.id, 'leg_press')).includes('warmup')).toBe(false);
  });

  it('keeps the kg value in step with each load', async () => {
    await setMeta({ liftStartDate: '2026-01-05' });
    await seedState('chest_press', { load: 135, loadKg: 61.23, phase: 1 });
    const s = await beginSession({ ids: ['chest_press'] });
    const row = (await getSessionSets(s.id))[0];
    expect(row).toMatchObject({ load: 135, unit: 'lb', loadKg: 61.23 });
  });

  it('allows only one active session, and writes nothing for the second', async () => {
    await beginSession({ ids: ['chest_press'] });
    const sessions = await db.liftSessions.count();
    const sets = await db.liftSets.count();
    await expect(beginSession({ ids: ['squat'], today: '2026-01-06' })).rejects.toThrow(
      'already in progress',
    );
    expect(await db.liftSessions.count()).toBe(sessions);
    expect(await db.liftSets.count()).toBe(sets);
  });

  it('refuses a session with no exercises', async () => {
    await expect(
      startSession({ focus: 'push', location: 'gym', items: [], today: '2026-01-05' }),
    ).rejects.toThrow('at least one');
  });
});

describe('editing sets', () => {
  it('marks a set done and changes reps and load, with the kg value following', async () => {
    const s = await beginSession({ ids: ['chest_press'] });
    const [first] = await getSessionSets(s.id);
    const updated = await updateSet(first.id, { done: true, reps: 9, load: 100 });
    expect(updated).toMatchObject({ done: true, reps: 9, load: 100, loadKg: 45.36 });
    expect((await db.liftSets.get(first.id))?.done).toBe(true);
    // Changing only reps leaves the load and kg alone.
    const again = await updateSet(first.id, { reps: 8 });
    expect(again).toMatchObject({ reps: 8, load: 100, loadKg: 45.36 });
  });

  it('rejects a bad value and writes nothing', async () => {
    const s = await beginSession({ ids: ['chest_press'] });
    const [first] = await getSessionSets(s.id);
    await expect(updateSet(first.id, { reps: -1 })).rejects.toThrow();
    await expect(updateSet(first.id, { load: -5 })).rejects.toThrow();
    await expect(updateSet(first.id, { reps: 2.5 })).rejects.toThrow();
    expect(await db.liftSets.get(first.id)).toEqual(first);
    await expect(updateSet('no-such-set', { done: true })).rejects.toThrow(
      'not in this session',
    );
  });

  it('adds a working set before the failure set, copying the last working set', async () => {
    await setMeta({ liftStartDate: '2026-01-05' });
    await seedState('chest_press', { load: 100, loadKg: 45.36 });
    const s = await beginSession({ ids: ['chest_press'], today: '2026-01-12' });
    const added = await addSet(s.id, 'chest_press');
    const kindsNow = await kinds(s.id, 'chest_press');
    expect(kindsNow).toEqual([
      'working',
      'working',
      'working',
      'working',
      'working',
      'working',
      'failure',
    ]);
    expect(added).toMatchObject({ kind: 'working', reps: 10, load: 100, done: false });
    const orders = (await getSessionSets(s.id)).map((r) => r.order);
    expect(orders).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it('adds a warm-up set after the other warm-ups', async () => {
    await setMeta({ liftStartDate: '2026-01-05' });
    await seedState('squat', { load: 225, phase: 3, loadKg: 102.06 });
    const s = await beginSession({ ids: ['squat'], today: '2026-02-09', focus: 'legs' });
    await addSet(s.id, 'squat', 'warmup');
    expect((await kinds(s.id, 'squat')).slice(0, 6)).toEqual([
      'warmup',
      'warmup',
      'warmup',
      'warmup',
      'warmup',
      'working',
    ]);
  });

  it('copes with an exercise that is not in the session', async () => {
    const s = await beginSession({ ids: ['chest_press'] });
    await expect(addSet(s.id, 'squat')).rejects.toThrow('not in this session');
  });

  it('removes a set and numbers the rest again', async () => {
    const s = await beginSession({ ids: ['chest_press'] });
    const sets = await getSessionSets(s.id);
    await removeSet(sets[1].id);
    const rest = await getSessionSets(s.id);
    expect(rest).toHaveLength(4);
    expect(rest.map((r) => r.order)).toEqual([0, 1, 2, 3]);
    await expect(removeSet('missing')).resolves.toBeUndefined();
  });

  it('keeps one exercise when another has sets added and removed', async () => {
    const s = await beginSession({ ids: ['chest_press', 'triceps_pushdown'] });
    const sets = await getSessionSets(s.id);
    await addSet(s.id, 'chest_press');
    await removeSet(sets.find((r) => r.exerciseId === 'triceps_pushdown')!.id);
    const now = await getSessionSets(s.id);
    expect(now.filter((r) => r.exerciseId === 'chest_press')).toHaveLength(6);
    expect(now.filter((r) => r.exerciseId === 'triceps_pushdown')).toHaveLength(4);
  });
});

describe('setting the load, the band and the ladder level', () => {
  it('sets the load of the sets not yet done, and leaves done sets and warm-ups', async () => {
    await setMeta({ liftStartDate: '2026-01-05' });
    await seedState('squat', { load: 225, phase: 3, loadKg: 102.06 });
    const s = await beginSession({ ids: ['squat'], today: '2026-02-09', focus: 'legs' });
    const sets = await getSessionSets(s.id);
    const firstWorking = sets.find((r) => r.kind === 'working')!;
    await updateSet(firstWorking.id, { done: true });
    await setExerciseLoad(s.id, 'squat', 235);

    const now = await getSessionSets(s.id);
    expect(now.find((r) => r.id === firstWorking.id)?.load).toBe(225); // done: untouched
    expect(now.filter((r) => r.kind === 'warmup').map((r) => r.load)).toEqual([
      45, 110, 160, 190,
    ]);
    expect(
      now
        .filter((r) => r.kind !== 'warmup' && !r.done)
        .every((r) => r.load === 235 && r.loadKg === 106.59),
    ).toBe(true);
    expect((await db.liftSessions.get(s.id))?.exercises[0].plan?.load).toBe(235);
  });

  it('sets a band level in the plan', async () => {
    const s = await beginSession({ ids: ['band_curl'], location: 'home' });
    await setExerciseLevel(s.id, 'band_curl', { bandLevel: 2 });
    expect((await db.liftSessions.get(s.id))?.exercises[0].plan?.bandLevel).toBe(2);
  });

  it('sets a ladder level and restarts the target for that level', async () => {
    const s = await beginSession({ ids: ['rr_dip'], location: 'home' });
    // Dips start on a hold level: 10 s.
    expect(s.exercises[0].plan).toMatchObject({
      ladderLevel: 1,
      measure: 'hold',
      reps: 10,
    });
    await setExerciseLevel(s.id, 'rr_dip', { ladderLevel: 3 });
    const plan = (await db.liftSessions.get(s.id))?.exercises[0].plan;
    expect(plan).toMatchObject({ ladderLevel: 3, measure: 'reps', reps: 5 });
    expect((await getSessionSets(s.id)).every((r) => r.reps === 5)).toBe(true);
    // And back to the hold level.
    await setExerciseLevel(s.id, 'rr_dip', { ladderLevel: 1 });
    expect((await db.liftSessions.get(s.id))?.exercises[0].plan).toMatchObject({
      measure: 'hold',
      reps: 10,
    });
  });

  it('refuses an exercise that is not in the session', async () => {
    const s = await beginSession({ ids: ['chest_press'] });
    await expect(setExerciseLevel(s.id, 'squat', { bandLevel: 1 })).rejects.toThrow(
      'not in this session',
    );
  });
});

describe('effort and notes', () => {
  it('sets and clears the effort rating', async () => {
    const s = await beginSession({ ids: ['chest_press'] });
    await setEffort(s.id, 'chest_press', 'hard');
    expect((await db.liftSessions.get(s.id))?.exercises[0].effort).toBe('hard');
    await setEffort(s.id, 'chest_press', undefined);
    expect((await db.liftSessions.get(s.id))?.exercises[0].effort).toBeUndefined();
  });

  it('creates a note for an exercise with no progress yet, and keeps the progress of one that has it', async () => {
    await saveNote('chest_press', 'Seat on 4', 'lb');
    expect(await db.exerciseState.get('chest_press')).toMatchObject({
      notes: 'Seat on 4',
      progress: 0,
      stallCount: 0,
    });
    expect(
      rowToProgress((await db.exerciseState.get('chest_press'))!).load,
    ).toBeUndefined();

    await seedState('squat', { load: 135, loadKg: 61.23, notes: '' });
    await saveNote('squat', 'Narrow stance', 'lb');
    expect(await db.exerciseState.get('squat')).toMatchObject({
      notes: 'Narrow stance',
      load: 135,
      phase: 1,
    });
  });
});

describe('finishing a session: the next prescription follows the rating', () => {
  async function runOnce(effort: 'easy' | 'solid' | 'hard' | 'missed', load = 100) {
    const s = await beginSession({ ids: ['chest_press'] });
    await setExerciseLoad(s.id, 'chest_press', load);
    await completeSession(s.id, { chest_press: effort });
    return (await db.exerciseState.get('chest_press'))!;
  }

  it.each([
    ['easy', 110], // +2 increments of 5
    ['solid', 105], // +1
    ['hard', 100], // hold
  ] as const)('rated %s: the next load is %f', async (effort, next) => {
    const state = await runOnce(effort);
    expect(state).toMatchObject({
      load: next,
      lastWorkingLoad: 100,
      phase: 1,
      stallCount: 0,
      unit: 'lb',
    });
    expect(state.loadKg).toBe(Math.round(next * 0.45359237 * 100) / 100);
  });

  it('holds and counts a session rated "missed reps"', async () => {
    expect(await runOnce('missed')).toMatchObject({ load: 100, stallCount: 1 });
  });

  it('marks the session done with an end time', async () => {
    const s = await beginSession({ ids: ['chest_press'] });
    await setExerciseLoad(s.id, 'chest_press', 100);
    await completeSession(
      s.id,
      { chest_press: 'solid' },
      {},
      new Date('2026-01-05T09:50:00'),
    );
    const done = await db.liftSessions.get(s.id);
    expect(done).toMatchObject({
      status: 'done',
      endedAt: new Date('2026-01-05T09:50:00').toISOString(),
    });
    expect(await getActiveSession()).toBeUndefined();
  });

  it('is what the next session shows: +2 increments after Easy, no change after Hard', async () => {
    for (const [effort, expected] of [
      ['easy', 110],
      ['hard', 100],
    ] as const) {
      await Promise.all(db.tables.map((t) => t.clear()));
      await onboard();
      const first = await beginSession({ ids: ['chest_press'] });
      await setExerciseLoad(first.id, 'chest_press', 100);
      await completeSession(first.id, { chest_press: effort });
      const second = await beginSession({ ids: ['chest_press'], today: '2026-01-07' });
      const rows = (await getSessionSets(second.id)).filter((r) => r.kind === 'working');
      expect(
        rows.every((r) => r.load === expected),
        effort,
      ).toBe(true);
      expect(second.exercises[0].plan).toMatchObject({
        load: expected,
        needsStart: false,
      });
    }
  });

  it('progresses from the load of the first done working set, not the prescribed load', async () => {
    const s = await beginSession({ ids: ['chest_press'] });
    await setExerciseLoad(s.id, 'chest_press', 100);
    const first = (await getSessionSets(s.id))[0];
    await updateSet(first.id, { load: 102.5 });
    await completeSession(s.id, { chest_press: 'solid' });
    expect(await db.exerciseState.get('chest_press')).toMatchObject({
      lastWorkingLoad: 102.5,
      load: 107.5,
    });
  });

  it('treats a set below the target reps as a miss, whatever the rating', async () => {
    const s = await beginSession({ ids: ['chest_press'] });
    await setExerciseLoad(s.id, 'chest_press', 100);
    await completeSession(
      s.id,
      { chest_press: 'solid' },
      { reps: (_k, i, target) => (i === 4 ? target - 2 : target) },
    );
    expect(await db.exerciseState.get('chest_press')).toMatchObject({
      load: 100,
      stallCount: 1,
    });
  });

  it('deloads after two misses in a row at the same load', async () => {
    for (const [i, today] of ['2026-01-05', '2026-01-07'].entries()) {
      const s = await beginSession({ ids: ['chest_press'], today });
      if (i === 0) await setExerciseLoad(s.id, 'chest_press', 100);
      await completeSession(
        s.id,
        { chest_press: 'solid' },
        { reps: (_k, n, t) => (n === 0 ? t - 1 : t) },
      );
    }
    expect(await db.exerciseState.get('chest_press')).toMatchObject({
      load: 90,
      stallCount: 0,
    });
  });

  it('is not changed by a failure set that stopped early, or by warm-ups', async () => {
    await setMeta({ liftStartDate: '2026-01-05' });
    await seedState('chest_press', { load: 100, loadKg: 45.36, phase: 1 });
    const s = await beginSession({ ids: ['chest_press'], today: '2026-01-12' });
    await completeSession(s.id, { chest_press: 'solid' }, { failureReps: 1 });
    expect(await db.exerciseState.get('chest_press')).toMatchObject({
      load: 105,
      stallCount: 0,
    });
  });

  it('jumps the load when a new phase starts', async () => {
    await setMeta({ liftStartDate: '2026-01-05' });
    await seedState('chest_press', {
      load: 130,
      loadKg: 58.97,
      lastWorkingLoad: 125,
      phase: 1,
    });
    const s = await beginSession({ ids: ['chest_press'], today: '2026-01-19' });
    // Week 3 is phase 2: 125 x 1.10 = 137.5, rounded up to 140.
    expect(s.exercises[0].plan).toMatchObject({
      phase: 2,
      week: 3,
      sets: 4,
      reps: 8,
      load: 140,
    });
    expect(
      (await getSessionSets(s.id)).every((r) => r.reps === 8 && r.load === 140),
    ).toBe(true);
    await completeSession(s.id, { chest_press: 'solid' });
    expect(await db.exerciseState.get('chest_press')).toMatchObject({
      load: 145,
      lastWorkingLoad: 140,
      phase: 2,
    });
  });

  it('raises the load once a calendar week in phase 3', async () => {
    await setMeta({ liftStartDate: '2026-01-05' });
    await seedState('chest_press', {
      load: 200,
      loadKg: 90.72,
      phase: 3,
      lastWorkingLoad: 195,
    });
    const mon = await beginSession({ ids: ['chest_press'], today: '2026-02-09' });
    await completeSession(mon.id, { chest_press: 'solid' }, { failureReps: 6 });
    expect((await db.exerciseState.get('chest_press'))?.load).toBe(205);
    const wed = await beginSession({ ids: ['chest_press'], today: '2026-02-11' });
    await completeSession(wed.id, { chest_press: 'solid' });
    expect((await db.exerciseState.get('chest_press'))?.load).toBe(205); // same week: holds
    const nextMon = await beginSession({ ids: ['chest_press'], today: '2026-02-16' });
    await completeSession(nextMon.id, { chest_press: 'solid' });
    expect((await db.exerciseState.get('chest_press'))?.load).toBe(210);
  });

  it('moves a band up and a ladder along', async () => {
    const s = await beginSession({ ids: ['band_curl', 'rr_pushup'], location: 'home' });
    await setExerciseLevel(s.id, 'band_curl', { bandLevel: 1 });
    await setExerciseLevel(s.id, 'rr_pushup', { ladderLevel: 2 });
    await completeSession(s.id, { band_curl: 'easy', rr_pushup: 'solid' });
    expect(await db.exerciseState.get('band_curl')).toMatchObject({
      bandLevel: 2,
      phase: 1,
    });
    expect(await db.exerciseState.get('rr_pushup')).toMatchObject({
      ladderLevel: 2,
      progress: 6,
    });
  });

  it('counts the max-reps set on a bodyweight failure week as part of the session, not a miss', async () => {
    await setMeta({ liftStartDate: '2026-01-05' });
    await seedState('rr_pushup', {
      load: undefined,
      loadKg: undefined,
      progress: 6,
      ladderLevel: 2,
      phase: 1,
    });
    const s = await beginSession({
      ids: ['rr_pushup'],
      today: '2026-01-12',
      location: 'home',
    });
    await completeSession(s.id, { rr_pushup: 'solid' }, { failureReps: 2 });
    expect(await db.exerciseState.get('rr_pushup')).toMatchObject({
      progress: 7,
      ladderLevel: 2,
      stallCount: 0,
    });
  });

  it('keeps the note kept for the exercise', async () => {
    await saveNote('chest_press', 'Seat on 4', 'lb');
    const s = await beginSession({ ids: ['chest_press'] });
    await setExerciseLoad(s.id, 'chest_press', 100);
    await completeSession(s.id, { chest_press: 'solid' });
    expect((await db.exerciseState.get('chest_press'))?.notes).toBe('Seat on 4');
  });

  it('uses kilograms for a kilogram user', async () => {
    await Promise.all(db.tables.map((t) => t.clear()));
    await onboard({ units: 'kg' });
    const s = await beginSession({ ids: ['chest_press'] });
    expect(s.exercises[0].plan?.unit).toBe('kg');
    await setExerciseLoad(s.id, 'chest_press', 50);
    await completeSession(s.id, { chest_press: 'easy' });
    expect(await db.exerciseState.get('chest_press')).toMatchObject({
      load: 55,
      unit: 'kg',
      loadKg: 55,
    });
  });

  it('leaves an exercise with no done sets alone, even with no rating', async () => {
    const s = await beginSession({ ids: ['chest_press', 'triceps_pushdown'] });
    await setExerciseLoad(s.id, 'chest_press', 100);
    await completeSession(s.id, { chest_press: 'solid' });
    expect(await db.exerciseState.get('triceps_pushdown')).toBeUndefined();
    expect(await db.exerciseState.get('chest_press')).toBeDefined();
  });

  it('leaves an exercise alone when only a warm-up was done', async () => {
    await setMeta({ liftStartDate: '2026-01-05' });
    await seedState('squat', { load: 225, phase: 3, loadKg: 102.06 });
    const s = await beginSession({ ids: ['squat'], today: '2026-02-09', focus: 'legs' });
    const warm = (await getSessionSets(s.id)).find((r) => r.kind === 'warmup')!;
    await updateSet(warm.id, { done: true });
    await finishSession(s.id);
    expect(await db.exerciseState.get('squat')).toMatchObject({ load: 225, phase: 3 });
    expect((await db.liftSessions.get(s.id))?.status).toBe('done');
  });

  it('refuses to finish while an exercise with sets done has no rating, and changes nothing', async () => {
    const s = await beginSession({ ids: ['chest_press', 'triceps_pushdown'] });
    await setExerciseLoad(s.id, 'chest_press', 100);
    await doAllSets(s.id, 'chest_press');
    await doAllSets(s.id, 'triceps_pushdown');
    await setEffort(s.id, 'chest_press', 'solid');
    let error: unknown;
    try {
      await finishSession(s.id);
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(FinishError);
    expect((error as FinishError).missing).toEqual(['triceps_pushdown']);
    expect(await db.exerciseState.count()).toBe(0);
    expect((await db.liftSessions.get(s.id))?.status).toBe('active');
  });

  it('cannot finish twice or finish a session that is not there', async () => {
    const s = await beginSession({ ids: ['chest_press'] });
    await finishSession(s.id);
    await expect(finishSession(s.id)).rejects.toThrow('already finished');
    await expect(finishSession('nope')).rejects.toThrow('does not exist');
  });

  it('can finish a session where nothing was done', async () => {
    const s = await beginSession({ ids: ['chest_press'] });
    await finishSession(s.id);
    expect(await db.exerciseState.count()).toBe(0);
  });
});

describe('discarding and resuming', () => {
  it('finds the active session and its sets again, as after closing the app', async () => {
    const s = await beginSession({ ids: ['chest_press'] });
    const [first] = await getSessionSets(s.id);
    await updateSet(first.id, { done: true, reps: 7 });
    await setEffort(s.id, 'chest_press', 'hard');

    const again = await getActiveSession();
    expect(again?.id).toBe(s.id);
    expect(again?.exercises[0].effort).toBe('hard');
    expect((await getSessionSets(s.id))[0]).toMatchObject({ done: true, reps: 7 });
  });

  it('discards a session and its sets, and leaves other sessions alone', async () => {
    const old = await beginSession({ ids: ['chest_press'], today: '2026-01-05' });
    await setExerciseLoad(old.id, 'chest_press', 100);
    await completeSession(old.id, { chest_press: 'solid' });
    const s = await beginSession({ ids: ['squat'], today: '2026-01-07', focus: 'legs' });
    await discardSession(s.id);
    expect(await db.liftSessions.get(s.id)).toBeUndefined();
    expect((await db.liftSets.toArray()).some((r) => r.sessionId === s.id)).toBe(false);
    expect(await db.liftSessions.get(old.id)).toBeDefined();
    expect((await db.liftSets.toArray()).some((r) => r.sessionId === old.id)).toBe(true);
    expect(await getActiveSession()).toBeUndefined();
    // The state from the finished session is untouched.
    expect(await db.exerciseState.get('chest_press')).toBeDefined();
  });
});

describe('the summary', () => {
  it('counts sets, volume and time, and has nothing to report for a first session', async () => {
    const s = await beginSession({ ids: ['chest_press'] });
    await setExerciseLoad(s.id, 'chest_press', 100);
    await completeSession(
      s.id,
      { chest_press: 'solid' },
      {},
      new Date('2026-01-05T09:45:00'),
    );
    const summary = (await loadSummary(s.id, '2026-01-05'))!;
    expect(summary.workSets).toBe(5);
    expect(summary.durationSec).toBe(2700);
    expect(summary.volumeKg).toBeCloseTo(5 * 10 * 45.36, 1);
    expect(summary.prs).toEqual([]);
    expect(summary.next).toHaveLength(1);
    expect(summary.next[0].prescription).toMatchObject({
      exerciseId: 'chest_press',
      load: 105,
      reps: 10,
      sets: 5,
    });
  });

  it('finds records against earlier sessions only', async () => {
    const one = await beginSession({ ids: ['chest_press'], today: '2026-01-05' });
    await setExerciseLoad(one.id, 'chest_press', 100);
    await completeSession(one.id, { chest_press: 'solid' });
    const two = await beginSession({ ids: ['chest_press'], today: '2026-01-07' }); // 105 lb
    await completeSession(two.id, { chest_press: 'solid' });

    const summary = (await loadSummary(two.id, '2026-01-07'))!;
    const types = summary.prs.map((p) => p.type).sort();
    expect(types).toEqual(['e1rm', 'heaviest']);
    const heaviest = summary.prs.find((p) => p.type === 'heaviest')!;
    expect(heaviest.value).toBeCloseTo(47.63, 2);
    expect(heaviest.previous).toBeCloseTo(45.36, 2);
    expect((await loadSummary(one.id, '2026-01-05'))!.prs).toEqual([]);

    // A later session does not change an older summary.
    const three = await beginSession({ ids: ['chest_press'], today: '2026-01-09' });
    await setExerciseLoad(three.id, 'chest_press', 200);
    await completeSession(three.id, { chest_press: 'solid' });
    expect(
      (await loadSummary(two.id, '2026-01-09'))!.prs.map((p) => p.type).sort(),
    ).toEqual(['e1rm', 'heaviest']);
  });

  it('shows the exercise state as the next prescription, week and phase included', async () => {
    const s = await beginSession({ ids: ['chest_press'], today: '2026-01-05' });
    await setExerciseLoad(s.id, 'chest_press', 125);
    await completeSession(s.id, { chest_press: 'solid' });
    // The program is now in week 3, phase 2. 125 x 1.10 rounds up to 140.
    const summary = (await loadSummary(s.id, '2026-01-19'))!;
    expect(summary.next[0].prescription).toMatchObject({
      phase: 2,
      load: 140,
      loadReason: 'phase_jump',
    });
  });

  it('is missing for an unknown session', async () => {
    expect(await loadSummary('nope')).toBeUndefined();
  });
});

describe('backup', () => {
  it('keeps sessions, sets with their plans, exercise state and the start date', async () => {
    const s = await beginSession({ ids: ['chest_press'] });
    await setExerciseLoad(s.id, 'chest_press', 100);
    await completeSession(s.id, { chest_press: 'easy' });
    const backup = await exportBackup();
    const json = JSON.parse(JSON.stringify(backup));
    await Promise.all(db.tables.map((t) => t.clear()));
    await applyImport(parseBackup(json), 'replace');

    const data = await loadLiftData();
    expect(data.meta.liftStartDate).toBe('2026-01-05');
    expect(data.sessions).toHaveLength(1);
    expect(data.sessions[0].exercises[0].plan).toMatchObject({
      reps: 10,
      scheme: 'load',
    });
    expect(data.sets).toHaveLength(5);
    expect(data.states[0]).toMatchObject({ exerciseId: 'chest_press', load: 110 });
  });

  it('still reads a session saved without a plan', async () => {
    const s = await beginSession({ ids: ['chest_press'] });
    const backup = JSON.parse(JSON.stringify(await exportBackup()));
    delete backup.data.liftSessions[0].exercises[0].plan;
    delete backup.data.meta[0].liftStartDate;
    expect(() => parseBackup(backup)).not.toThrow();
    expect(s.id).toBeTruthy();
  });
});

describe('adjustSet', () => {
  it('moves reps and load by an amount and keeps the kg value in step', async () => {
    const s = await beginSession({ ids: ['chest_press'] });
    await setExerciseLoad(s.id, 'chest_press', 100);
    const [first] = await getSessionSets(s.id);
    const up = await adjustSet(first.id, { load: 5, reps: -1 });
    expect(up).toMatchObject({ load: 105, reps: 9, loadKg: 47.63 });
  });

  it('counts two changes made one after the other, whatever was on screen', async () => {
    const s = await beginSession({ ids: ['chest_press'] });
    await setExerciseLoad(s.id, 'chest_press', 100);
    const [first] = await getSessionSets(s.id);
    // Two quick taps on "+5" both start from the stored value.
    await Promise.all([
      adjustSet(first.id, { load: 5 }),
      adjustSet(first.id, { load: 5 }),
    ]);
    expect((await db.liftSets.get(first.id))?.load).toBe(110);
  });

  it('never goes below 0, and keeps float noise out of a load', async () => {
    const s = await beginSession({ ids: ['chest_press'] });
    const [first] = await getSessionSets(s.id);
    expect(await adjustSet(first.id, { load: -5, reps: -50 })).toMatchObject({
      load: 0,
      reps: 0,
    });
    await adjustSet(first.id, { load: 0.1 });
    const after = await adjustSet(first.id, { load: 0.2 });
    expect(after.load).toBe(0.3);
  });

  it('refuses a set that is not there', async () => {
    await expect(adjustSet('nope', { reps: 1 })).rejects.toThrow('not in this session');
  });
});

describe('review fixes', () => {
  it('forgets the start date when the first session is discarded', async () => {
    const s = await beginSession({ ids: ['chest_press'] });
    expect((await db.meta.get('app'))?.liftStartDate).toBe('2026-01-05');
    await discardSession(s.id);
    expect((await db.meta.get('app'))?.liftStartDate).toBeUndefined();
    // A later first session starts the program again.
    await beginSession({ ids: ['chest_press'], today: '2026-02-02' });
    expect((await db.meta.get('app'))?.liftStartDate).toBe('2026-02-02');
  });

  it('keeps the start date when an earlier session was finished', async () => {
    const a = await beginSession({ ids: ['chest_press'] });
    await finishSession(a.id);
    const b = await beginSession({ ids: ['chest_press'], today: '2026-01-12' });
    await discardSession(b.id);
    expect((await db.meta.get('app'))?.liftStartDate).toBe('2026-01-05');
  });

  it('flips done inside one transaction, so two quick taps end where they should', async () => {
    const s = await beginSession({ ids: ['chest_press'] });
    const [first] = await getSessionSets(s.id);
    await setExerciseLoad(s.id, 'chest_press', 100);
    const [a, b] = await Promise.all([toggleDone(first.id), toggleDone(first.id)]);
    expect([a.done, b.done]).toEqual([true, false]);
    expect((await db.liftSets.get(first.id))?.done).toBe(false);
    await expect(toggleDone('nope')).rejects.toThrow('not in this session');
  });

  it('does not treat a note-only row as progress', async () => {
    await saveNote('rr_pushup', 'Hands wide', 'lb');
    const data = await loadLiftData();
    expect(hasProgress(data.states.find((r) => r.exerciseId === 'rr_pushup')!)).toBe(
      false,
    );
    expect(progressById(data.states).rr_pushup).toBeUndefined();
  });

  it('still asks for a ladder level after a note was saved before the first session', async () => {
    await saveNote('rr_pushup', 'Hands wide', 'lb');
    const s = await beginSession({ ids: ['rr_pushup'], location: 'home' });
    const plan = (await getActiveSession())!.exercises[0].plan!;
    expect(plan.needsStart).toBe(true);
    await setExerciseLevel(s.id, 'rr_pushup', { ladderLevel: 2 });
    await completeSession(s.id, { rr_pushup: 'solid' });
    const row = (await db.exerciseState.get('rr_pushup'))!;
    expect(row.notes).toBe('Hands wide');
    expect(hasProgress(row)).toBe(true);
  });
});

describe('deleting a finished session', () => {
  async function two() {
    const a = await beginSession({ ids: ['chest_press'], today: '2026-01-05' });
    await setExerciseLoad(a.id, 'chest_press', 100);
    await completeSession(
      a.id,
      { chest_press: 'solid' },
      {},
      new Date('2026-01-05T10:00:00'),
    );
    const afterA = (await db.exerciseState.get('chest_press'))!;
    const b = await beginSession({ ids: ['chest_press'], today: '2026-01-07' });
    await completeSession(
      b.id,
      { chest_press: 'solid' },
      {},
      new Date('2026-01-07T10:00:00'),
    );
    const afterB = (await db.exerciseState.get('chest_press'))!;
    return { a, b, afterA, afterB };
  }

  it('puts the weight back when it was the latest session for the exercise', async () => {
    const { b, afterA, afterB } = await two();
    expect(afterB.load).not.toBe(afterA.load);
    const res = await deleteLiftSession(b.id);
    expect(res.restored).toEqual(['chest_press']);
    expect((await db.exerciseState.get('chest_press'))?.load).toBe(afterA.load);
    expect(await db.liftSessions.get(b.id)).toBeUndefined();
    expect((await db.liftSets.toArray()).some((r) => r.sessionId === b.id)).toBe(false);
  });

  it('keeps the weights when an older session is deleted', async () => {
    const { a, afterB } = await two();
    const res = await deleteLiftSession(a.id);
    expect(res.restored).toEqual([]);
    expect((await db.exerciseState.get('chest_press'))?.load).toBe(afterB.load);
    expect(await db.liftSessions.get(a.id)).toBeUndefined();
  });

  it('keeps the weights for a session finished before the earlier state was kept', async () => {
    const { b, afterB } = await two();
    const row = (await db.liftSessions.get(b.id))!;
    await db.liftSessions.put({ ...row, stateBefore: undefined });
    expect((await deleteLiftSession(b.id)).restored).toEqual([]);
    expect((await db.exerciseState.get('chest_press'))?.load).toBe(afterB.load);
  });

  it('forgets the exercise and the program start when the only session goes', async () => {
    const a = await beginSession({ ids: ['chest_press'], today: '2026-01-05' });
    await setExerciseLoad(a.id, 'chest_press', 100);
    await completeSession(a.id, { chest_press: 'solid' });
    await deleteLiftSession(a.id);
    expect(await db.exerciseState.get('chest_press')).toBeUndefined();
    expect((await getMeta()).liftStartDate).toBeUndefined();
  });

  it('keeps a note written after the session when the state is put back', async () => {
    const a = await beginSession({ ids: ['chest_press'], today: '2026-01-05' });
    await setExerciseLoad(a.id, 'chest_press', 100);
    await completeSession(a.id, { chest_press: 'solid' });
    await saveNote('chest_press', 'seat 4', 'lb');
    await deleteLiftSession(a.id);
    const row = await db.exerciseState.get('chest_press');
    expect(row?.notes).toBe('seat 4');
    expect(row && hasProgress(row)).toBe(false);
  });
});
