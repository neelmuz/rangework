import { beginSession, completeSession, onboard } from '../test/liftHelpers';
import { db } from './db';
import { setExerciseLevel, setExerciseLoad, loadLiftData } from './lift';
import {
  catalogOf,
  detailsOf,
  engineContext,
  finishedSessions,
  focusesDone,
  lastDoneByExercise,
  lastLocation,
  liftWeek,
  progressById,
  progressToRow,
  rowToProgress,
  setHistory,
  suggestedFocus,
} from './liftContext';
import { setMeta } from './repos';
import { STRENGTH_EXERCISES } from './seed';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  await onboard();
});

async function logSession(
  ids: string[],
  today: string,
  opts: {
    focus?: 'push' | 'legs' | 'pull';
    location?: 'gym' | 'home';
    load?: number;
  } = {},
) {
  const s = await beginSession({
    ids,
    today,
    focus: opts.focus,
    location: opts.location,
  });
  for (const id of ids) {
    if (id.startsWith('rr_')) await setExerciseLevel(s.id, id, { ladderLevel: 2 });
    else if (id.startsWith('band_')) await setExerciseLevel(s.id, id, { bandLevel: 1 });
    else if (opts.load !== undefined) await setExerciseLoad(s.id, id, opts.load);
  }
  await completeSession(
    s.id,
    Object.fromEntries(ids.map((id) => [id, 'solid' as const])),
  );
  return s;
}

describe('catalog and details', () => {
  it('has the seed exercises, then custom ones', async () => {
    expect(catalogOf([])).toHaveLength(STRENGTH_EXERCISES.length);
    const custom = {
      id: 'custom_x',
      name: 'Cable fly',
      focus: 'push' as const,
      primaryMuscles: ['chest'],
      equipment: ['cable'],
      kind: 'isolation' as const,
      incrementClass: 'isolation',
      location: 'gym' as const,
      failureSetMode: 'true' as const,
      scheme: 'load' as const,
      cues: ['Soft elbows.'],
      homeAlternatives: [],
      custom: true as const,
    };
    expect(catalogOf([custom])).toHaveLength(STRENGTH_EXERCISES.length + 1);
    expect(catalogOf([custom]).at(-1)).toMatchObject({ id: 'custom_x', focus: 'push' });
    expect(detailsOf([custom]).custom_x.name).toBe('Cable fly');
    expect(detailsOf([]).chest_press.name).toBeTruthy();
  });
});

describe('exercise state rows', () => {
  it('round trips through the engine shape, with the kg value in step', () => {
    const row = progressToRow(
      'chest_press',
      {
        unit: 'lb',
        load: 135,
        lastWorkingLoad: 130,
        phase: 2,
        stallCount: 1,
        lastIncreaseDate: '2026-01-12',
      },
      'Seat 4',
    );
    expect(row).toMatchObject({
      exerciseId: 'chest_press',
      load: 135,
      loadKg: 61.23,
      progress: 0,
      notes: 'Seat 4',
      phase: 2,
      lastWorkingLoad: 130,
      stallCount: 1,
    });
    expect(rowToProgress(row)).toEqual({
      unit: 'lb',
      load: 135,
      lastWorkingLoad: 130,
      phase: 2,
      stallCount: 1,
      lastIncreaseDate: '2026-01-12',
      ladderLevel: undefined,
      target: undefined,
      bandLevel: undefined,
    });
  });

  it('keeps a bodyweight target in the progress field', () => {
    const row = progressToRow(
      'rr_pushup',
      { unit: 'lb', stallCount: 0, ladderLevel: 3, target: 7 },
      '',
    );
    expect(row).toMatchObject({ progress: 7, ladderLevel: 3 });
    expect(row.load).toBeUndefined();
    expect(rowToProgress(row)).toMatchObject({
      target: 7,
      ladderLevel: 3,
      load: undefined,
    });
  });

  it('maps rows by exercise id', () => {
    const rows = [
      progressToRow('a', { unit: 'kg', load: 50, stallCount: 0 }, ''),
      progressToRow('b', { unit: 'kg', load: 60, stallCount: 0 }, ''),
    ];
    expect(Object.keys(progressById(rows))).toEqual(['a', 'b']);
  });
});

describe('history helpers', () => {
  it('lists only finished sessions, oldest first', async () => {
    await logSession(['chest_press'], '2026-01-07', { load: 100 });
    await logSession(['squat'], '2026-01-05', { focus: 'legs', load: 100 });
    await beginSession({ ids: ['chest_press'], today: '2026-01-09' }); // still active
    const data = await loadLiftData();
    expect(finishedSessions(data.sessions).map((s) => s.date)).toEqual([
      '2026-01-05',
      '2026-01-07',
    ]);
  });

  it('finds the last date each exercise was done, from sets that were done', async () => {
    await logSession(['chest_press', 'triceps_pushdown'], '2026-01-05', { load: 50 });
    await logSession(['chest_press'], '2026-01-12');
    const data = await loadLiftData();
    expect(lastDoneByExercise(data.sessions, data.sets)).toEqual({
      chest_press: '2026-01-12',
      triceps_pushdown: '2026-01-05',
    });
  });

  it('ignores an unfinished session and sets that were not done', async () => {
    await beginSession({ ids: ['chest_press'], today: '2026-01-05' });
    const data = await loadLiftData();
    expect(lastDoneByExercise(data.sessions, data.sets)).toEqual({});
  });

  it('remembers where the last finished session was', async () => {
    const empty = await loadLiftData();
    expect(lastLocation(empty.sessions)).toBeUndefined();
    await logSession(['chest_press'], '2026-01-05', { load: 100 });
    await logSession(['rr_pushup'], '2026-01-07', { location: 'home', focus: 'push' });
    expect(lastLocation((await loadLiftData()).sessions)).toBe('home');
  });
});

describe('the focus rotation', () => {
  it('suggests Push first, then Legs, Pull, and Push again', async () => {
    expect(suggestedFocus((await loadLiftData()).sessions)).toBe('push');
    await logSession(['chest_press'], '2026-01-05', { load: 100 });
    expect(suggestedFocus((await loadLiftData()).sessions)).toBe('legs');
    await logSession(['squat'], '2026-01-07', { focus: 'legs', load: 100 });
    expect(suggestedFocus((await loadLiftData()).sessions)).toBe('pull');
    await logSession(['lat_pulldown'], '2026-01-09', { focus: 'pull', load: 80 });
    expect(suggestedFocus((await loadLiftData()).sessions)).toBe('push');
  });

  it('does not skip a focus after days off, and continues from a focus picked by hand', async () => {
    await logSession(['chest_press'], '2026-01-05', { load: 100 });
    // Three weeks pass. The next focus is still Legs.
    expect(suggestedFocus((await loadLiftData()).sessions)).toBe('legs');
    // The user picked Pull instead. The rotation goes on from Pull.
    await logSession(['lat_pulldown'], '2026-01-26', { focus: 'pull', load: 80 });
    const data = await loadLiftData();
    expect(focusesDone(data.sessions)).toEqual(['push', 'pull']);
    expect(suggestedFocus(data.sessions)).toBe('push');
  });

  it('does not count a session that was not finished', async () => {
    await beginSession({ ids: ['chest_press'], today: '2026-01-05' });
    expect(suggestedFocus((await loadLiftData()).sessions)).toBe('push');
  });
});

describe('program week', () => {
  const meta = (liftStartDate?: string) => ({
    id: 'app' as const,
    schemaVersion: 1,
    liftStartDate,
  });

  it('is week 1 before any session and counts calendar weeks from the first one', () => {
    expect(liftWeek(meta(), '2026-01-05', 'monday')).toBe(1);
    expect(liftWeek(meta('2026-01-07'), '2026-01-07', 'monday')).toBe(1);
    expect(liftWeek(meta('2026-01-07'), '2026-01-12', 'monday')).toBe(2);
    expect(liftWeek(meta('2026-01-07'), '2026-02-09', 'monday')).toBe(6);
  });

  it('follows the week start day and is never below 1', () => {
    expect(liftWeek(meta('2026-01-07'), '2026-01-11', 'sunday')).toBe(2);
    expect(liftWeek(meta('2026-01-07'), '2026-01-11', 'monday')).toBe(1);
    expect(liftWeek(meta('2026-01-20'), '2026-01-01', 'monday')).toBe(1);
  });
});

describe('engine context', () => {
  it('reads the program, increments, unit and dumbbell jump from the stored data', async () => {
    const data = await loadLiftData();
    const ctx = engineContext(data);
    expect(ctx.unit).toBe('lb');
    expect(ctx.program.phases[0]).toMatchObject({ sets: 5, reps: 10 });
    expect(ctx.increments.lb.upper_compound).toBe(5);
    expect(ctx.weekStart).toBe('monday');
    expect(ctx.ladders.pushup).toBeDefined();
    expect(ctx.equipment?.dumbbellStep).toBeUndefined();
  });

  it('carries the home dumbbell jump', async () => {
    await Promise.all(db.tables.map((t) => t.clear()));
    await onboard({
      equipment: { keys: ['dumbbell'], unit: 'lb', dumbbellMax: 50, dumbbellStep: 2.5 },
    });
    expect(engineContext(await loadLiftData()).equipment).toEqual({
      unit: 'lb',
      dumbbellStep: 2.5,
    });
  });
});

describe('set history', () => {
  it('has the sets of finished sessions with their dates', async () => {
    await logSession(['chest_press'], '2026-01-05', { load: 100 });
    const data = await loadLiftData();
    const history = setHistory(data.sessions, data.sets);
    expect(history).toHaveLength(5);
    expect(history[0]).toMatchObject({
      exerciseId: 'chest_press',
      date: '2026-01-05',
      done: true,
      kind: 'working',
      loadKg: 45.36,
    });
  });

  it('can stop before a session, so a summary compares with earlier sessions only', async () => {
    const a = await logSession(['chest_press'], '2026-01-05', { load: 100 });
    const b = await logSession(['chest_press'], '2026-01-07');
    const data = await loadLiftData();
    const sessionB = data.sessions.find((s) => s.id === b.id)!;
    const before = setHistory(data.sessions, data.sets, sessionB.startedAt);
    expect(new Set(before.map((r) => r.date))).toEqual(new Set(['2026-01-05']));
    expect(data.sessions.find((s) => s.id === a.id)).toBeDefined();
  });

  it('does not include an unfinished session', async () => {
    await beginSession({ ids: ['chest_press'], today: '2026-01-05' });
    const data = await loadLiftData();
    expect(setHistory(data.sessions, data.sets)).toEqual([]);
  });

  it('attaches the ladder level of the session to bodyweight sets', async () => {
    await logSession(['rr_pushup'], '2026-01-05', { location: 'home' });
    const data = await loadLiftData();
    const history = setHistory(data.sessions, data.sets);
    expect(history.every((h) => h.ladderLevel === 2)).toBe(true);
    await setMeta({ liftStartDate: '2026-01-05' });
  });
});
