import { DEFAULT_PROGRAM, type ProgramConfig } from '../../config/program';
import { ctx, ex } from '../../test/strengthFixtures';
import { prescribe } from './prescription';
import type { ExerciseProgress } from './types';

const at = (week: number, over: Parameters<typeof ctx>[0] = {}) => ({
  ...ctx(over),
  week,
});

const progress = (over: Partial<ExerciseProgress> = {}): ExerciseProgress => ({
  unit: 'lb',
  stallCount: 0,
  ...over,
});

describe('sets, reps and rest by phase', () => {
  it.each([
    // week, phase, sets, reps, rest (compound), rest (isolation)
    [1, 1, 5, 10, 90, 90],
    [2, 1, 5, 10, 90, 90],
    [3, 2, 4, 8, 90, 90],
    [5, 2, 4, 8, 90, 90],
    [6, 3, 5, 5, 180, 90],
    [20, 3, 5, 5, 180, 90],
  ])('week %i is phase %i: %i x %i', (week, phase, sets, reps, compoundRest, isoRest) => {
    const compound = prescribe(
      ex('chest_press'),
      progress({ load: 100, phase }),
      at(week),
    );
    expect(compound).toMatchObject({
      phase,
      sets,
      targetSets: sets,
      reps,
      restSec: compoundRest,
      measure: 'reps',
    });
    const iso = prescribe(ex('biceps_curl'), progress({ load: 30, phase }), at(week));
    expect(iso.restSec).toBe(isoRest);
  });

  it('treats a week before the program starts as week 1', () => {
    expect(prescribe(ex('chest_press'), undefined, at(0))).toMatchObject({
      week: 1,
      phase: 1,
      sets: 5,
      reps: 10,
    });
    expect(prescribe(ex('chest_press'), undefined, at(-3)).week).toBe(1);
  });

  it('follows edited sets and reps', () => {
    const program: ProgramConfig = {
      ...DEFAULT_PROGRAM,
      phases: [
        { sets: 3, reps: 12, weeks: 2 },
        { sets: 4, reps: 8, weeks: 3 },
        { sets: 6, reps: 3 },
      ],
    };
    const p = prescribe(
      ex('chest_press'),
      progress({ load: 100, phase: 1 }),
      at(1, { program }),
    );
    expect([p.sets, p.reps]).toEqual([3, 12]);
    expect(
      prescribe(ex('chest_press'), progress({ load: 100, phase: 3 }), at(9, { program }))
        .sets,
    ).toBe(6);
  });
});

describe('failure set (TRAINING_RULES 1 and 4.4)', () => {
  it('adds one final set to failure every other week, on machines and cables', () => {
    const none = prescribe(ex('chest_press'), progress({ load: 100, phase: 1 }), at(1));
    expect(none.failureSet).toBeNull();
    const week2 = prescribe(ex('chest_press'), progress({ load: 100, phase: 1 }), at(2));
    expect(week2.failureSet).toEqual({ mode: 'failure', extra: true });
    // The extra set is not one of the sets that must hit the target.
    expect([week2.sets, week2.targetSets]).toEqual([5, 5]);
    expect(
      prescribe(ex('lat_pulldown'), progress({ load: 100, phase: 1 }), at(4)).failureSet
        ?.mode,
    ).toBe('failure');
  });

  it('asks for max reps with 1 rep left on squat, deadlift and overhead press', () => {
    for (const id of ['squat', 'deadlift', 'overhead_press']) {
      const p = prescribe(ex(id), progress({ load: 100, phase: 1 }), at(2));
      expect(p.failureSet).toEqual({ mode: 'technical', extra: true });
    }
  });

  it('can run every week or never', () => {
    const every = { ...DEFAULT_PROGRAM, failureFrequency: 'every' as const };
    const off = { ...DEFAULT_PROGRAM, failureFrequency: 'off' as const };
    const weeks = [1, 2, 3, 4];
    expect(
      weeks.map(
        (w) =>
          prescribe(
            ex('chest_press'),
            progress({ load: 100, phase: 1 }),
            at(w, { program: every }),
          ).failureSet !== null,
      ),
    ).toEqual([true, true, true, true]);
    expect(
      weeks.map(
        (w) =>
          prescribe(
            ex('chest_press'),
            progress({ load: 100, phase: 1 }),
            at(w, { program: off }),
          ).failureSet !== null,
      ),
    ).toEqual([false, false, false, false]);
  });

  it('makes the last bodyweight set the max-reps set, not an extra set', () => {
    const p = prescribe(ex('rr_pushup'), progress({ ladderLevel: 2, target: 6 }), at(2));
    expect(p.failureSet).toEqual({ mode: 'max_good_form', extra: false });
    expect([p.sets, p.targetSets]).toEqual([3, 2]);
    const plain = prescribe(
      ex('rr_pushup'),
      progress({ ladderLevel: 2, target: 6 }),
      at(1),
    );
    expect([plain.sets, plain.targetSets, plain.failureSet]).toEqual([3, 3, null]);
    // The same goes for bodyweight exercises with no ladder.
    expect(prescribe(ex('reverse_crunch'), undefined, at(4)).failureSet).toEqual({
      mode: 'max_good_form',
      extra: false,
    });
  });
});

describe('load and the starting load', () => {
  it('asks for a starting load the first time and gives no formula', () => {
    const p = prescribe(ex('chest_press'), undefined, at(1));
    expect(p).toMatchObject({ needsStart: true, loadReason: 'start', increment: 5 });
    expect(p.load).toBeUndefined();
    expect(prescribe(ex('chest_press'), progress(), at(1)).needsStart).toBe(true);
  });

  it('continues with the stored load inside a phase', () => {
    const p = prescribe(
      ex('chest_press'),
      progress({ load: 130, lastWorkingLoad: 125, phase: 2 }),
      at(4),
    );
    expect(p).toMatchObject({ load: 130, loadReason: 'continue', needsStart: false });
  });

  it('carries the load when the stored phase is missing', () => {
    expect(prescribe(ex('chest_press'), progress({ load: 130 }), at(4)).load).toBe(130);
  });

  it('gives the increment for the exercise', () => {
    expect(
      prescribe(ex('squat'), progress({ load: 100, phase: 1 }), at(1)).increment,
    ).toBe(10);
    expect(
      prescribe(
        ex('chest_press'),
        progress({ load: 100, phase: 1 }),
        at(1, { unit: 'kg' }),
      ).increment,
    ).toBe(2.5);
  });
});

describe('phase jump (TRAINING_RULES 2: last working load x 1.10, rounded up)', () => {
  it.each([
    // lift, last working load, next stored load, week, expected first load
    ['chest_press', 125, 130, 3, 140], // 137.5 rounds up to 140
    ['chest_press', 180, 185, 6, 200], // 198 rounds up to 200
    ['chest_press', 115, 120, 3, 130], // 126.5 rounds up to 130
    ['chest_press', 155, 160, 6, 175], // 170.5 rounds up to 175
    ['chest_press', 100, 100, 3, 110], // exactly 110
    ['squat', 100, 110, 3, 110], // 110.00000000000001 must not become 120
    ['squat', 135, 145, 3, 150], // 148.5 on a 10 lb grid rounds up to 150
    ['squat', 200, 210, 6, 220], // 220.00000000000003 stays 220
  ] as const)(
    '%s: last lifted %f, jumping in week %i gives %f',
    (id, last, next, week, expected) => {
      const phase = week === 3 ? 1 : 2;
      const p = prescribe(
        ex(id),
        progress({ load: next, lastWorkingLoad: last, phase }),
        at(week),
      );
      expect(p).toMatchObject({ load: expected, loadReason: 'phase_jump' });
    },
  );

  it('starts from the load actually lifted, not from the load stored for next time', () => {
    const p = prescribe(
      ex('chest_press'),
      progress({ load: 200, lastWorkingLoad: 100, phase: 1 }),
      at(3),
    );
    expect(p.load).toBe(110);
  });

  it('falls back to the stored load when the last lifted load is not known', () => {
    expect(
      prescribe(ex('chest_press'), progress({ load: 100, phase: 1 }), at(3)).load,
    ).toBe(110);
  });

  it('applies the factor once, even when a whole phase was skipped', () => {
    // Last trained in phase 1, back in phase 3.
    const p = prescribe(
      ex('chest_press'),
      progress({ load: 130, lastWorkingLoad: 125, phase: 1 }),
      at(8),
    );
    expect(p).toMatchObject({ load: 140, loadReason: 'phase_jump' });
    expect(p.load).not.toBe(155); // 125 x 1.1 x 1.1 rounded up
  });

  it('is the same every time it is asked before a session is logged', () => {
    const state = progress({ load: 130, lastWorkingLoad: 125, phase: 1 });
    expect(prescribe(ex('chest_press'), state, at(3))).toEqual(
      prescribe(ex('chest_press'), state, at(3)),
    );
  });

  it('uses the factor that was set for the phase', () => {
    const program = { ...DEFAULT_PROGRAM, phaseJump: { toPhase2: 1.05, toPhase3: 1.2 } };
    const state = progress({ load: 130, lastWorkingLoad: 125, phase: 1 });
    expect(prescribe(ex('chest_press'), state, at(3, { program })).load).toBe(135); // 131.25
    expect(
      prescribe(ex('chest_press'), { ...state, phase: 2 }, at(6, { program })).load,
    ).toBe(150); // 150
  });

  it('does not jump downward when the phase went back', () => {
    const p = prescribe(
      ex('chest_press'),
      progress({ load: 150, lastWorkingLoad: 145, phase: 3 }),
      at(1),
    );
    expect(p).toMatchObject({ load: 150, loadReason: 'continue' });
  });

  it('keeps loads on the grid for a dumbbell exercise with its own jump', () => {
    const state = progress({ load: 42.5, lastWorkingLoad: 40, phase: 1 });
    const p = prescribe(
      ex('db_bench_press'),
      state,
      at(3, { equipment: { unit: 'lb', dumbbellStep: 2.5 } }),
    );
    // 40 x 1.1 is 44, rounded up to the 2.5 grid.
    expect(p.load).toBe(45);
    expect(p.increment).toBe(2.5);
  });

  it('converts a load stored in the other unit, on the increment grid', () => {
    // 60 kg is 132.3 lb, which is 130 on the 5 lb grid. x 1.1 is 143, rounded up to 145.
    const state = progress({ unit: 'kg', load: 62.5, lastWorkingLoad: 60, phase: 1 });
    expect(prescribe(ex('chest_press'), state, at(3)).load).toBe(145);
    // No phase change: just the stored load in lb.
    expect(
      prescribe(ex('chest_press'), progress({ unit: 'kg', load: 60, phase: 2 }), at(4))
        .load,
    ).toBe(130);
  });
});

describe('bands', () => {
  it('asks for a starting band the first time', () => {
    expect(prescribe(ex('band_curl'), undefined, at(1))).toMatchObject({
      needsStart: true,
      bandLevel: 0,
      scheme: 'band_level',
      sets: 5,
      reps: 10,
    });
  });

  it('keeps the band inside a phase and raises it by one at a phase jump', () => {
    expect(
      prescribe(ex('band_curl'), progress({ bandLevel: 1, phase: 1 }), at(2)),
    ).toMatchObject({ bandLevel: 1, loadReason: 'continue' });
    expect(
      prescribe(ex('band_curl'), progress({ bandLevel: 1, phase: 1 }), at(3)),
    ).toMatchObject({ bandLevel: 2, loadReason: 'phase_jump', sets: 4, reps: 8 });
    expect(
      prescribe(ex('band_curl'), progress({ bandLevel: 2, phase: 2 }), at(6)).bandLevel,
    ).toBe(3);
  });

  it('stops at the heaviest band', () => {
    expect(
      prescribe(ex('band_curl'), progress({ bandLevel: 3, phase: 2 }), at(6)).bandLevel,
    ).toBe(3);
  });

  it('uses the failure set rule of the exercise', () => {
    expect(
      prescribe(ex('band_curl'), progress({ bandLevel: 1, phase: 1 }), at(2)).failureSet,
    ).toEqual({ mode: 'failure', extra: true });
  });
});

describe('bodyweight', () => {
  it('starts a ladder at level 1, 3 x 5, and asks the user to pick a level', () => {
    expect(prescribe(ex('rr_pushup'), undefined, at(1))).toMatchObject({
      scheme: 'ladder',
      sets: 3,
      targetSets: 3,
      reps: 5,
      measure: 'reps',
      ladderLevel: 1,
      needsStart: true,
      restSec: 90,
      failureSet: null,
    });
  });

  it('ignores the 5 x 10, 4 x 8 and 5 x 5 phases', () => {
    for (const week of [1, 3, 6]) {
      const p = prescribe(
        ex('rr_pushup'),
        progress({ ladderLevel: 2, target: 6 }),
        at(week),
      );
      expect([p.sets, p.reps]).toEqual([3, 6]);
    }
  });

  it('reads level and target from the stored state', () => {
    expect(
      prescribe(ex('rr_pushup'), progress({ ladderLevel: 3, target: 7 }), at(1)),
    ).toMatchObject({ ladderLevel: 3, reps: 7, measure: 'reps', needsStart: false });
  });

  it('prescribes seconds for a hold level', () => {
    // Dips start with a parallel bar support hold.
    expect(prescribe(ex('rr_dip'), undefined, at(1))).toMatchObject({
      ladderLevel: 1,
      measure: 'hold',
      reps: 10,
    });
    expect(
      prescribe(ex('rr_dip'), progress({ ladderLevel: 1, target: 25 }), at(1)).reps,
    ).toBe(25);
    expect(
      prescribe(ex('rr_dip'), progress({ ladderLevel: 2, target: 6 }), at(1)),
    ).toMatchObject({ measure: 'reps', reps: 6 });
  });

  it('prescribes 3 sets and a target for bodyweight exercises with no ladder', () => {
    expect(prescribe(ex('reverse_crunch'), undefined, at(1))).toMatchObject({
      sets: 3,
      reps: 5,
      needsStart: false,
      scheme: 'reps',
    });
    const p = prescribe(ex('reverse_crunch'), progress({ target: 9 }), at(1));
    expect(p.reps).toBe(9);
    expect(p.ladderLevel).toBeUndefined();
  });
});
