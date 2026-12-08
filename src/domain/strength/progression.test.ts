import { ctx, ex } from '../../test/strengthFixtures';
import { hitTargets, progressExercise, type SessionResult } from './progression';
import type { Effort, ExerciseProgress } from './types';

const work = (n: number, reps: number) =>
  Array.from({ length: n }, () => ({ reps, kind: 'working' as const, done: true }));

const result = (over: Partial<SessionResult> = {}): SessionResult => ({
  date: '2026-01-05',
  load: 100,
  targetReps: 10,
  targetSets: 5,
  sets: work(5, 10),
  effort: 'solid',
  ...over,
});

const state = (over: Partial<ExerciseProgress> = {}): ExerciseProgress => ({
  unit: 'lb',
  stallCount: 0,
  ...over,
});

const at = (week: number, over: Parameters<typeof ctx>[0] = {}) => ({
  ...ctx(over),
  week,
});

/** A session that missed: one set short of the target reps. */
const missed = (over: Partial<SessionResult> = {}) =>
  result({ sets: [...work(4, 10), { reps: 8, kind: 'working', done: true }], ...over });

describe('hitTargets', () => {
  it('needs every required set, each at the target reps', () => {
    expect(hitTargets(result())).toBe(true);
    expect(hitTargets(missed())).toBe(false);
    expect(hitTargets(result({ sets: work(4, 10) }))).toBe(false); // a set short
  });

  it('accepts extra reps', () => {
    expect(hitTargets(result({ sets: work(5, 12) }))).toBe(true);
  });

  it('ignores warm-up sets, the failure set and sets not done', () => {
    const sets = [
      { reps: 8, kind: 'warmup' as const, done: true },
      ...work(5, 10),
      { reps: 3, kind: 'failure' as const, done: true },
    ];
    expect(hitTargets(result({ sets }))).toBe(true);
    const undone = [...work(4, 10), { reps: 10, kind: 'working' as const, done: false }];
    expect(hitTargets(result({ sets: undone }))).toBe(false);
  });

  it('is false when the user rated the session "missed", whatever the reps were', () => {
    expect(hitTargets(result({ effort: 'missed' }))).toBe(false);
  });

  it('counts only the required sets when the last set is the max-reps set', () => {
    // A bodyweight failure week: 3 sets, the last is max reps. Two must hit the target.
    const sets = [...work(2, 6), { reps: 2, kind: 'failure' as const, done: true }];
    expect(hitTargets(result({ targetReps: 6, targetSets: 2, sets }))).toBe(true);
  });
});

describe('phases 1 and 2: double progression, per session (TRAINING_RULES 2)', () => {
  it.each([
    // exercise, week, load, effort, expected next load
    ['chest_press', 1, 100, 'easy', 110], // +2 increments of 5
    ['chest_press', 1, 100, 'solid', 105], // +1
    ['chest_press', 1, 100, 'hard', 100], // hold
    ['chest_press', 4, 100, 'easy', 110],
    ['chest_press', 4, 100, 'solid', 105],
    ['chest_press', 4, 100, 'hard', 100],
    ['squat', 1, 100, 'easy', 120], // increments of 10
    ['squat', 2, 100, 'solid', 110],
    ['squat', 5, 135, 'hard', 135],
    ['biceps_curl', 1, 30, 'easy', 40],
  ] as const)(
    '%s, week %i, %f lb, rated %s: next %f',
    (id, week, load, effort, expected) => {
      const sets = id === 'chest_press' && week >= 3 ? work(4, 8) : work(5, 10);
      const next = progressExercise(
        ex(id),
        state({ load }),
        result({
          load,
          effort,
          sets,
          targetSets: sets.length,
          targetReps: week >= 3 ? 8 : 10,
        }),
        at(week),
      );
      expect(next.load).toBe(expected);
      expect(next.stallCount).toBe(0);
    },
  );

  it('uses the kg increments in kg', () => {
    const next = progressExercise(
      ex('chest_press'),
      state({ unit: 'kg', load: 60 }),
      result({ load: 60, effort: 'easy' }),
      at(1, { unit: 'kg' }),
    );
    expect(next.load).toBe(65); // +2 x 2.5
    expect(next.unit).toBe('kg');
    const solid = progressExercise(
      ex('squat'),
      state({ unit: 'kg', load: 100 }),
      result({ load: 100 }),
      at(1, { unit: 'kg' }),
    );
    expect(solid.load).toBe(105); // +1 x 5
  });

  it('records the load lifted and the phase', () => {
    const next = progressExercise(
      ex('chest_press'),
      state({ load: 100, phase: 1 }),
      result(),
      at(3),
    );
    expect(next).toMatchObject({ lastWorkingLoad: 100, phase: 2, load: 105, unit: 'lb' });
  });

  it('builds from the load actually lifted, not the prescribed one', () => {
    const next = progressExercise(
      ex('chest_press'),
      state({ load: 100 }),
      result({ load: 112.5, effort: 'solid' }),
      at(1),
    );
    expect(next.load).toBe(117.5);
    expect(next.lastWorkingLoad).toBe(112.5);
  });

  describe('missed reps', () => {
    it('holds the load after one miss', () => {
      const next = progressExercise(
        ex('chest_press'),
        state({ load: 100 }),
        missed(),
        at(1),
      );
      expect(next).toMatchObject({ load: 100, stallCount: 1 });
    });

    it('holds after a session rated "missed" even if the reps were hit', () => {
      const next = progressExercise(
        ex('chest_press'),
        state({ load: 100 }),
        result({ effort: 'missed' }),
        at(1),
      );
      expect(next).toMatchObject({ load: 100, stallCount: 1 });
    });

    it.each([
      ['chest_press', 100],
      ['chest_press', 135],
      ['chest_press', 52.5],
      ['squat', 225],
      ['squat', 135],
    ] as const)(
      'drops about 10 percent, on the increment grid, after two misses in a row: %s at %f',
      (id, load) => {
        const after = progressExercise(
          ex(id),
          state({ load, stallCount: 1 }),
          missed({ load }),
          at(1),
        );
        const inc = id === 'squat' ? 10 : 5;
        expect(after.load! % inc).toBe(0);
        expect(Math.abs(after.load! - load * 0.9)).toBeLessThanOrEqual(inc / 2);
        expect(after.stallCount).toBe(0);
      },
    );

    it('gives exact drops for round numbers', () => {
      const drop = (id: string, load: number) =>
        progressExercise(ex(id), state({ load, stallCount: 1 }), missed({ load }), at(1))
          .load;
      expect(drop('chest_press', 100)).toBe(90);
      expect(drop('chest_press', 135)).toBe(120);
      expect(drop('chest_press', 45)).toBe(40);
      expect(drop('squat', 100)).toBe(90);
      expect(drop('squat', 225)).toBe(200);
      expect(drop('squat', 135)).toBe(120);
    });

    it('resets the count after the drop, so the next miss only holds', () => {
      const first = progressExercise(
        ex('chest_press'),
        state({ load: 100, stallCount: 1 }),
        missed(),
        at(1),
      );
      expect(first).toMatchObject({ load: 90, stallCount: 0 });
      const next = progressExercise(
        ex('chest_press'),
        first,
        missed({ load: 90 }),
        at(1),
      );
      expect(next).toMatchObject({ load: 90, stallCount: 1 });
    });

    it('resets the count after a good session', () => {
      const next = progressExercise(
        ex('chest_press'),
        state({ load: 100, stallCount: 1 }),
        result(),
        at(1),
      );
      expect(next.stallCount).toBe(0);
      expect(next.load).toBe(105);
    });

    it('does not count a hard session that hit its reps as a miss', () => {
      const next = progressExercise(
        ex('chest_press'),
        state({ load: 100, stallCount: 1 }),
        result({ effort: 'hard' }),
        at(1),
      );
      expect(next).toMatchObject({ load: 100, stallCount: 0 });
    });

    it('never drops below one increment', () => {
      const next = progressExercise(
        ex('chest_press'),
        state({ load: 5, stallCount: 1 }),
        missed({ load: 5 }),
        at(1),
      );
      expect(next.load).toBe(5);
    });
  });

  it('leaves the state alone when no load was logged', () => {
    const before = state({ load: 100, stallCount: 1 });
    expect(
      progressExercise(ex('chest_press'), before, result({ load: undefined }), at(1)),
    ).toEqual(before);
    expect(
      progressExercise(ex('chest_press'), before, result({ load: 0 }), at(1)),
    ).toEqual(before);
    expect(
      progressExercise(ex('chest_press'), undefined, result({ load: undefined }), at(1)),
    ).toMatchObject({ stallCount: 0 });
  });

  it('creates the state after the first session, from the load the user entered', () => {
    const next = progressExercise(
      ex('chest_press'),
      undefined,
      result({ load: 80 }),
      at(1),
    );
    expect(next).toMatchObject({
      load: 85,
      lastWorkingLoad: 80,
      phase: 1,
      stallCount: 0,
    });
  });
});

describe('phase 3: one increase per calendar week (TRAINING_RULES 2)', () => {
  const p3 = (over: Partial<SessionResult> = {}) =>
    result({ targetReps: 5, targetSets: 5, sets: work(5, 5), ...over });

  it('adds one increment after a session that hit 5 x 5, whether rated Easy or Solid', () => {
    for (const effort of ['easy', 'solid'] as Effort[]) {
      const next = progressExercise(
        ex('chest_press'),
        state({ load: 200, phase: 3 }),
        p3({ load: 200, effort, date: '2026-02-09' }),
        at(6),
      );
      expect(next.load).toBe(205);
      expect(next.lastIncreaseDate).toBe('2026-02-09');
    }
  });

  it('does not add load after a Hard session', () => {
    const next = progressExercise(
      ex('chest_press'),
      state({ load: 200, phase: 3 }),
      p3({ load: 200, effort: 'hard', date: '2026-02-09' }),
      at(6),
    );
    expect(next.load).toBe(200);
    expect(next.lastIncreaseDate).toBeUndefined();
  });

  it('adds at most one increase in a calendar week', () => {
    const afterMon = progressExercise(
      ex('chest_press'),
      state({ load: 200, phase: 3 }),
      p3({ load: 200, date: '2026-02-09' }),
      at(6),
    );
    expect(afterMon.load).toBe(205);
    const afterWed = progressExercise(
      ex('chest_press'),
      afterMon,
      p3({ load: 205, date: '2026-02-11' }),
      at(6),
    );
    expect(afterWed.load).toBe(205); // same week, so it holds
    const afterFri = progressExercise(
      ex('chest_press'),
      afterWed,
      p3({ load: 205, date: '2026-02-13' }),
      at(6),
    );
    expect(afterFri.load).toBe(205);
    const nextMon = progressExercise(
      ex('chest_press'),
      afterFri,
      p3({ load: 205, date: '2026-02-16' }),
      at(7),
    );
    expect(nextMon.load).toBe(210); // a new week
  });

  it('lets a Hard session in a week keep the one increase for a later session', () => {
    const hard = progressExercise(
      ex('chest_press'),
      state({ load: 200, phase: 3 }),
      p3({ load: 200, effort: 'hard', date: '2026-02-09' }),
      at(6),
    );
    const solid = progressExercise(
      ex('chest_press'),
      hard,
      p3({ load: 200, date: '2026-02-11' }),
      at(6),
    );
    expect(solid.load).toBe(205);
  });

  it('follows the week start day when deciding what is the same week', () => {
    const base = state({ load: 200, phase: 3, lastIncreaseDate: '2026-02-07' }); // a Saturday
    const sunday = p3({ load: 200, date: '2026-02-08' });
    // Monday weeks: Saturday and Sunday are the same week, so it holds.
    expect(progressExercise(ex('chest_press'), base, sunday, at(6)).load).toBe(200);
    // Sunday weeks: Sunday starts a new week, so it can increase.
    expect(
      progressExercise(ex('chest_press'), base, sunday, at(6, { weekStart: 'sunday' }))
        .load,
    ).toBe(205);
  });

  it('drops 10 percent after two sessions with missed reps, then goes on', () => {
    const missed3 = (load: number, date: string) =>
      p3({ load, date, sets: [...work(4, 5), { reps: 4, kind: 'working', done: true }] });
    const one = progressExercise(
      ex('chest_press'),
      state({ load: 200, phase: 3, stallCount: 0 }),
      missed3(200, '2026-02-09'),
      at(6),
    );
    expect(one).toMatchObject({ load: 200, stallCount: 1 });
    const two = progressExercise(
      ex('chest_press'),
      one,
      missed3(200, '2026-02-11'),
      at(6),
    );
    expect(two).toMatchObject({ load: 180, stallCount: 0 });
    // And it can climb again the next week.
    const back = progressExercise(
      ex('chest_press'),
      two,
      p3({ load: 180, date: '2026-02-16' }),
      at(7),
    );
    expect(back.load).toBe(185);
  });

  it('is still double progression in week 5, the last week of phase 2', () => {
    const w5 = progressExercise(
      ex('chest_press'),
      state({ load: 160, phase: 2 }),
      result({
        load: 160,
        effort: 'easy',
        targetReps: 8,
        targetSets: 4,
        sets: work(4, 8),
      }),
      at(5),
    );
    expect(w5.load).toBe(170);
    const w6 = progressExercise(
      ex('chest_press'),
      state({ load: 200, phase: 2 }),
      p3({ load: 200, effort: 'easy', date: '2026-02-09' }),
      at(6),
    );
    expect(w6.load).toBe(205);
  });

  it('works on a 10 lb grid for lower-body lifts and in kg', () => {
    expect(
      progressExercise(
        ex('squat'),
        state({ load: 300, phase: 3 }),
        p3({ load: 300, date: '2026-02-09' }),
        at(6),
      ).load,
    ).toBe(310);
    expect(
      progressExercise(
        ex('chest_press'),
        state({ unit: 'kg', load: 90, phase: 3 }),
        p3({ load: 90, date: '2026-02-09' }),
        at(6, { unit: 'kg' }),
      ).load,
    ).toBe(92.5);
  });
});

describe('dumbbell lifts use the smallest dumbbell jump', () => {
  it('moves by the dumbbell step, not the class increment', () => {
    const c = at(1, { equipment: { unit: 'lb', dumbbellStep: 2.5 } });
    const next = progressExercise(
      ex('db_bench_press'),
      state({ load: 40 }),
      result({ load: 40, effort: 'easy' }),
      c,
    );
    expect(next.load).toBe(45); // +2 x 2.5
  });

  it('drops to the nearest dumbbell size', () => {
    const c = at(1, { equipment: { unit: 'lb', dumbbellStep: 5 } });
    const next = progressExercise(
      ex('goblet_squat'),
      state({ load: 45, stallCount: 1 }),
      missed({ load: 45 }),
      c,
    );
    expect(next.load).toBe(40); // 40.5 rounds to 40
  });
});

describe('bands (TRAINING_RULES 6.1)', () => {
  const band = (level: number, stall = 0) =>
    state({ bandLevel: level, stallCount: stall });
  const bandResult = (level: number, over: Partial<SessionResult> = {}) =>
    result({ load: undefined, bandLevel: level, ...over });

  it.each([
    [0, 'easy', 1],
    [0, 'solid', 1],
    [1, 'hard', 1],
    [2, 'easy', 3],
    [3, 'easy', 3], // the heaviest band
    [3, 'solid', 3],
  ] as const)('level %i rated %s goes to %i', (level, effort, expected) => {
    expect(
      progressExercise(ex('band_curl'), band(level), bandResult(level, { effort }), at(1))
        .bandLevel,
    ).toBe(expected);
  });

  it('holds after one miss and drops a level after two', () => {
    const one = progressExercise(
      ex('band_curl'),
      band(2),
      bandResult(2, { sets: work(5, 7) }),
      at(1),
    );
    expect(one).toMatchObject({ bandLevel: 2, stallCount: 1 });
    const two = progressExercise(
      ex('band_curl'),
      one,
      bandResult(2, { sets: work(5, 7) }),
      at(1),
    );
    expect(two).toMatchObject({ bandLevel: 1, stallCount: 0 });
  });

  it('never goes below the lightest band', () => {
    const next = progressExercise(
      ex('band_curl'),
      band(0, 1),
      bandResult(0, { sets: work(5, 5) }),
      at(1),
    );
    expect(next.bandLevel).toBe(0);
  });

  it('resets the miss count after a good session', () => {
    expect(
      progressExercise(ex('band_curl'), band(1, 1), bandResult(1), at(1)).stallCount,
    ).toBe(0);
  });

  it('creates the state after the first session from the band the user chose', () => {
    expect(
      progressExercise(ex('band_curl'), undefined, bandResult(1), at(1)),
    ).toMatchObject({ bandLevel: 2, phase: 1 });
  });

  it('keeps the same rules in phase 3', () => {
    const r = bandResult(1, { targetReps: 5, sets: work(5, 5) });
    expect(progressExercise(ex('band_curl'), band(1), r, at(6)).bandLevel).toBe(2);
  });
});

describe('bodyweight ladders (TRAINING_RULES 6.2)', () => {
  const lad = (level: number, target: number, stall = 0) =>
    state({ ladderLevel: level, target, stallCount: stall, phase: undefined });
  const bw = (level: number, target: number, over: Partial<SessionResult> = {}) =>
    result({
      load: undefined,
      ladderLevel: level,
      targetReps: target,
      targetSets: 3,
      sets: work(3, target),
      ...over,
    });

  it.each([
    [5, 6],
    [6, 7],
    [7, 8],
  ])('adds one rep per set each session: %i to %i', (from, to) => {
    const next = progressExercise(ex('rr_pushup'), lad(2, from), bw(2, from), at(1));
    expect(next).toMatchObject({ target: to, ladderLevel: 2 });
  });

  it('moves up a level at 3 x 8 and restarts at 5', () => {
    const next = progressExercise(ex('rr_pushup'), lad(2, 8), bw(2, 8), at(1));
    expect(next).toMatchObject({ ladderLevel: 3, target: 5 });
  });

  it('stays at 3 x 8 on the top level', () => {
    // The pushup ladder has 5 levels.
    const next = progressExercise(ex('rr_pushup'), lad(5, 8), bw(5, 8), at(1));
    expect(next).toMatchObject({ ladderLevel: 5, target: 8 });
  });

  it('holds on a miss and counts it', () => {
    const next = progressExercise(
      ex('rr_pushup'),
      lad(2, 6),
      bw(2, 6, { sets: [...work(2, 6), { reps: 4, kind: 'working', done: true }] }),
      at(1),
    );
    expect(next).toMatchObject({ target: 6, ladderLevel: 2, stallCount: 1 });
  });

  it('after two misses goes back to 5 reps, or down a level if already at 5', () => {
    const missSets = (target: number) => [
      ...work(2, target),
      { reps: target - 2, kind: 'working' as const, done: true },
    ];
    const backTo5 = progressExercise(
      ex('rr_pushup'),
      lad(3, 7, 1),
      bw(3, 7, { sets: missSets(7) }),
      at(1),
    );
    expect(backTo5).toMatchObject({ target: 5, ladderLevel: 3, stallCount: 0 });
    const down = progressExercise(
      ex('rr_pushup'),
      lad(3, 5, 1),
      bw(3, 5, { sets: missSets(5) }),
      at(1),
    );
    expect(down).toMatchObject({ target: 5, ladderLevel: 2, stallCount: 0 });
    const floor = progressExercise(
      ex('rr_pushup'),
      lad(1, 5, 1),
      bw(1, 5, { sets: missSets(5) }),
      at(1),
    );
    expect(floor).toMatchObject({ target: 5, ladderLevel: 1 });
  });

  it('resets the miss count after a good session', () => {
    expect(
      progressExercise(ex('rr_pushup'), lad(2, 6, 1), bw(2, 6), at(1)).stallCount,
    ).toBe(0);
  });

  it('builds holds from 10 s in steps of 5 s to 30 s, then moves up', () => {
    // Dips start on a parallel bar support hold.
    let s = lad(1, 10);
    const seen: number[] = [];
    for (let i = 0; i < 4; i++) {
      s = progressExercise(ex('rr_dip'), s, bw(1, s.target!), at(1));
      seen.push(s.target!);
    }
    expect(seen).toEqual([15, 20, 25, 30]);
    expect(s.ladderLevel).toBe(1);
    // All 3 sets reached 30 s: up to level 2, which counts reps, starting at 5.
    s = progressExercise(ex('rr_dip'), s, bw(1, 30), at(1));
    expect(s).toMatchObject({ ladderLevel: 2, target: 5 });
  });

  it('after two missed holds goes back to 10 s', () => {
    const missHold = [...work(2, 25), { reps: 18, kind: 'working' as const, done: true }];
    const next = progressExercise(
      ex('rr_dip'),
      lad(1, 25, 1),
      bw(1, 25, { sets: missHold }),
      at(1),
    );
    expect(next).toMatchObject({ ladderLevel: 1, target: 10, stallCount: 0 });
  });

  it('moves down from a rep level to the hold level when it falls to level 1', () => {
    const missSets = [...work(2, 5), { reps: 3, kind: 'working' as const, done: true }];
    const next = progressExercise(
      ex('rr_dip'),
      lad(2, 5, 1),
      bw(2, 5, { sets: missSets }),
      at(1),
    );
    expect(next).toMatchObject({ ladderLevel: 1, target: 10 });
  });

  it('ignores the effort rating and the phases', () => {
    for (const effort of ['easy', 'solid', 'hard'] as Effort[]) {
      for (const week of [1, 4, 8]) {
        expect(
          progressExercise(ex('rr_pushup'), lad(2, 5), bw(2, 5, { effort }), at(week))
            .target,
        ).toBe(6);
      }
    }
  });

  it('is not hurt by a failure week: the max-reps set is not a miss', () => {
    // Failure week: 2 sets at the target and a last set to max reps that stopped at 3.
    const sets = [...work(2, 6), { reps: 3, kind: 'failure' as const, done: true }];
    const next = progressExercise(
      ex('rr_pushup'),
      lad(2, 6),
      bw(2, 6, { targetSets: 2, sets }),
      at(2),
    );
    expect(next).toMatchObject({ target: 7, stallCount: 0 });
  });

  it('creates the state after the first session from the level the user chose', () => {
    expect(progressExercise(ex('rr_pushup'), undefined, bw(2, 5), at(1))).toMatchObject({
      ladderLevel: 2,
      target: 6,
    });
  });
});

describe('bodyweight exercises with no ladder', () => {
  const bw = (target: number, over: Partial<SessionResult> = {}) =>
    result({
      load: undefined,
      targetReps: target,
      targetSets: 3,
      sets: work(3, target),
      ...over,
    });
  const stateAt = (target: number, stall = 0) => state({ target, stallCount: stall });

  it('adds a rep per set each session up to the ceiling of 12, then holds', () => {
    let s: ExerciseProgress | undefined = stateAt(5);
    const targets: number[] = [];
    for (let i = 0; i < 9; i++) {
      s = progressExercise(ex('reverse_crunch'), s, bw(s.target!), at(1));
      targets.push(s.target!);
    }
    expect(targets).toEqual([6, 7, 8, 9, 10, 11, 12, 12, 12]);
    expect(s.ladderLevel).toBeUndefined();
  });

  it('goes back to 5 reps after two misses and has nowhere lower to go', () => {
    const miss = (t: number) => [
      ...work(2, t),
      { reps: t - 1, kind: 'working' as const, done: true },
    ];
    const back = progressExercise(
      ex('reverse_crunch'),
      stateAt(9, 1),
      bw(9, { sets: miss(9) }),
      at(1),
    );
    expect(back).toMatchObject({ target: 5, stallCount: 0 });
    const floor = progressExercise(
      ex('reverse_crunch'),
      stateAt(5, 1),
      bw(5, { sets: miss(5) }),
      at(1),
    );
    expect(floor.target).toBe(5);
  });
});

describe('review fixes', () => {
  describe('the deload always takes something off', () => {
    const drop = (id: string, load: number) =>
      progressExercise(ex(id), state({ load, stallCount: 1 }), missed({ load }), at(1))
        .load!;

    it.each([
      // exercise, load, expected load after the second miss
      ['chest_press', 100, 90], // 90 exactly
      ['chest_press', 135, 120], // 121.5 is nearest to 120
      ['chest_press', 25, 20], // 22.5 would round back to 25, so one increment comes off
      ['chest_press', 30, 25], // 27 is nearest to 25
      ['chest_press', 20, 15], // 18 would round back to 20
      ['chest_press', 10, 5], // 9 would round back to 10
      ['chest_press', 5, 5], // nothing lighter than one increment
      ['squat', 100, 90],
      ['squat', 40, 30], // 36 would round back to 40
      ['squat', 30, 20],
      ['squat', 20, 10],
      ['squat', 10, 10],
    ] as const)('%s at %f drops to %f', (id, load, expected) => {
      expect(drop(id, load)).toBe(expected);
    });

    it('is lower than the load that was missed whenever there is room', () => {
      for (const load of [
        10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 95, 100, 105, 225,
      ]) {
        expect(drop('chest_press', load), `${load} lb`).toBeLessThan(load);
        expect(drop('chest_press', load) % 5).toBe(0);
      }
    });

    it('resets the count after the drop', () => {
      const next = progressExercise(
        ex('chest_press'),
        state({ load: 25, stallCount: 1 }),
        missed({ load: 25 }),
        at(1),
      );
      expect(next).toMatchObject({ load: 20, stallCount: 0 });
    });
  });

  describe('misses count only on the same load and phase', () => {
    it('does not deload when the second miss is at a different load', () => {
      // One miss at 100. The user then lifts 105 and misses again: that is one miss at 105.
      const first = progressExercise(
        ex('chest_press'),
        state({ load: 100 }),
        missed({ load: 100 }),
        at(1),
      );
      expect(first.stallCount).toBe(1);
      const second = progressExercise(
        ex('chest_press'),
        first,
        missed({ load: 105 }),
        at(1),
      );
      expect(second).toMatchObject({ load: 105, stallCount: 1 });
    });

    it('does not carry a miss across a phase jump', () => {
      // A miss at the end of phase 2, then a miss at the first, jumped load of phase 3.
      const end2 = progressExercise(
        ex('chest_press'),
        state({ load: 180, lastWorkingLoad: 180, phase: 2 }),
        missed({ load: 180, targetReps: 8, targetSets: 4, sets: work(3, 7) }),
        at(5),
      );
      expect(end2.stallCount).toBe(1);
      const start3 = progressExercise(
        ex('chest_press'),
        end2,
        result({
          load: 200,
          targetReps: 5,
          targetSets: 5,
          sets: work(4, 4),
          date: '2026-02-09',
        }),
        at(6),
      );
      expect(start3).toMatchObject({ load: 200, stallCount: 1 });
    });

    it('still deloads after two misses at the same load in the same phase', () => {
      const a = progressExercise(
        ex('chest_press'),
        state({ load: 100, lastWorkingLoad: 100, phase: 1 }),
        missed({ load: 100 }),
        at(1),
      );
      const b = progressExercise(ex('chest_press'), a, missed({ load: 100 }), at(1));
      expect(b).toMatchObject({ load: 90, stallCount: 0 });
    });

    it('keeps the count for a state saved before the last load was recorded', () => {
      const old = state({ load: 100, stallCount: 1 });
      expect(
        progressExercise(ex('chest_press'), old, missed({ load: 100 }), at(1)).load,
      ).toBe(90);
    });

    it('applies to bands: a band changed by hand starts the count again', () => {
      const first = progressExercise(
        ex('band_curl'),
        state({ bandLevel: 2 }),
        result({ load: undefined, bandLevel: 2, sets: work(5, 7) }),
        at(1),
      );
      expect(first.stallCount).toBe(1);
      const other = progressExercise(
        ex('band_curl'),
        first,
        result({ load: undefined, bandLevel: 3, sets: work(5, 7) }),
        at(1),
      );
      expect(other).toMatchObject({ bandLevel: 3, stallCount: 1 });
    });

    it('applies to bands across a phase jump', () => {
      const prev = state({ bandLevel: 1, stallCount: 1, phase: 1 });
      // The jump raises the band to 2 for phase 2, so the miss is at a new band.
      const next = progressExercise(
        ex('band_curl'),
        prev,
        result({
          load: undefined,
          bandLevel: 2,
          targetReps: 8,
          targetSets: 4,
          sets: work(4, 6),
        }),
        at(3),
      );
      expect(next).toMatchObject({ bandLevel: 2, stallCount: 1 });
    });

    it('applies to bodyweight work: a different target starts the count again', () => {
      const bwr = (level: number, target: number) =>
        result({
          load: undefined,
          ladderLevel: level,
          targetReps: target,
          targetSets: 3,
          sets: [...work(2, target), { reps: target - 2, kind: 'working', done: true }],
        });
      const first = progressExercise(
        ex('rr_pushup'),
        state({ ladderLevel: 2, target: 6 }),
        bwr(2, 6),
        at(1),
      );
      expect(first.stallCount).toBe(1);
      const other = progressExercise(ex('rr_pushup'), first, bwr(2, 5), at(1));
      expect(other).toMatchObject({ target: 5, stallCount: 1, ladderLevel: 2 });
      const sameAgain = progressExercise(ex('rr_pushup'), first, bwr(2, 6), at(1));
      expect(sameAgain).toMatchObject({ target: 5, stallCount: 0 }); // two in a row at 6: back to 5
    });
  });

  describe('bands follow the weekly cap in phase 3 (TRAINING_RULES 6.1)', () => {
    const p3 = (level: number, date: string) =>
      result({
        load: undefined,
        bandLevel: level,
        targetReps: 5,
        targetSets: 5,
        sets: work(5, 5),
        date,
      });

    it('rises at most once a calendar week', () => {
      const monday = progressExercise(
        ex('band_curl'),
        state({ bandLevel: 0, phase: 3 }),
        p3(0, '2026-02-09'),
        at(6),
      );
      expect(monday.bandLevel).toBe(1);
      const wednesday = progressExercise(
        ex('band_curl'),
        monday,
        p3(1, '2026-02-11'),
        at(6),
      );
      expect(wednesday.bandLevel).toBe(1);
      const friday = progressExercise(
        ex('band_curl'),
        wednesday,
        p3(1, '2026-02-13'),
        at(6),
      );
      expect(friday.bandLevel).toBe(1);
      const nextMonday = progressExercise(
        ex('band_curl'),
        friday,
        p3(1, '2026-02-16'),
        at(7),
      );
      expect(nextMonday.bandLevel).toBe(2);
    });

    it('still rises every session in phases 1 and 2', () => {
      let s = state({ bandLevel: 0 });
      const levels: number[] = [];
      for (const date of ['2026-01-05', '2026-01-07', '2026-01-09']) {
        s = progressExercise(
          ex('band_curl'),
          s,
          result({ load: undefined, bandLevel: s.bandLevel, sets: work(5, 10), date }),
          at(1),
        );
        levels.push(s.bandLevel!);
      }
      expect(levels).toEqual([1, 2, 3]);
    });

    it('follows the week start day', () => {
      const base = state({ bandLevel: 1, phase: 3, lastIncreaseDate: '2026-02-07' }); // a Saturday
      const sunday = p3(1, '2026-02-08');
      expect(progressExercise(ex('band_curl'), base, sunday, at(6)).bandLevel).toBe(1);
      expect(
        progressExercise(ex('band_curl'), base, sunday, at(6, { weekStart: 'sunday' }))
          .bandLevel,
      ).toBe(2);
    });

    it('still holds after a Hard session in phase 3', () => {
      const hard = progressExercise(
        ex('band_curl'),
        state({ bandLevel: 1, phase: 3 }),
        { ...p3(1, '2026-02-09'), effort: 'hard' },
        at(6),
      );
      expect(hard.bandLevel).toBe(1);
      // A Hard session does not use up the week's rise.
      const solid = progressExercise(ex('band_curl'), hard, p3(1, '2026-02-11'), at(6));
      expect(solid.bandLevel).toBe(2);
    });
  });

  describe('a max-reps last set on a bodyweight failure week', () => {
    // 3 sets prescribed, 2 must reach 6 reps, the third is max reps.
    const failureWeek = (last: { reps: number; kind: 'working' | 'failure' }) =>
      result({
        load: undefined,
        ladderLevel: 2,
        targetReps: 6,
        targetSets: 2,
        sets: [...work(2, 6), { ...last, done: true }],
      });

    it('is not held against the user when logged as a failure set', () => {
      expect(hitTargets(failureWeek({ reps: 2, kind: 'failure' }))).toBe(true);
    });

    it('is not held against the user even when logged as a plain working set', () => {
      expect(hitTargets(failureWeek({ reps: 2, kind: 'working' }))).toBe(true);
      const next = progressExercise(
        ex('rr_pushup'),
        state({ ladderLevel: 2, target: 6 }),
        failureWeek({ reps: 2, kind: 'working' }),
        at(2),
      );
      expect(next).toMatchObject({ target: 7, stallCount: 0 });
    });

    it('still needs the required sets to hit the target', () => {
      const short = result({
        load: undefined,
        ladderLevel: 2,
        targetReps: 6,
        targetSets: 2,
        sets: [
          { reps: 6, kind: 'working', done: true },
          { reps: 5, kind: 'working', done: true },
          { reps: 9, kind: 'working', done: true },
        ],
      });
      expect(hitTargets(short)).toBe(false);
      expect(
        hitTargets(
          result({
            targetReps: 6,
            targetSets: 2,
            sets: [
              { reps: 6, kind: 'working', done: true },
              { reps: 9, kind: 'failure', done: true },
            ],
          }),
        ),
      ).toBe(false);
    });

    it('ignores sets beyond the required number, which is what a max-reps set is', () => {
      expect(
        hitTargets(
          result({
            targetSets: 5,
            targetReps: 10,
            sets: [...work(5, 10), { reps: 3, kind: 'working', done: true }],
          }),
        ),
      ).toBe(true);
    });
  });
});
