import { detectPRs, e1rm, recordsFor, type SetLog } from './e1rm';
import { weeklySetsPerMuscle } from './volume';

const set = (over: Partial<SetLog> & { loadKg: number; reps: number }): SetLog => ({
  exerciseId: 'chest_press',
  kind: 'working',
  done: true,
  date: '2026-01-05',
  ...over,
});

describe('e1rm (Epley)', () => {
  it.each([
    [100, 1, 100],
    [100, 2, 106.667],
    [100, 5, 116.667],
    [100, 8, 126.667],
    [100, 10, 133.333],
    [60, 10, 80],
  ])('%f for %i reps is about %f', (load, reps, expected) => {
    expect(e1rm(load, reps)).toBeCloseTo(expected, 2);
  });

  it('gives exactly the load for one rep', () => {
    expect(e1rm(142.5, 1)).toBe(142.5);
  });

  it.each([
    [100, 11],
    [100, 12],
    [100, 0],
    [100, -1],
    [0, 5],
    [-20, 5],
    [Number.NaN, 5],
    [100, Number.NaN],
    [Infinity, 5],
  ])('has no estimate for %f x %f', (load, reps) => {
    expect(e1rm(load, reps)).toBeNull();
  });
});

describe('recordsFor', () => {
  it('finds the heaviest set, the most reps at each load and the best e1RM', () => {
    const r = recordsFor([
      set({ loadKg: 100, reps: 5, date: '2026-01-05' }),
      set({ loadKg: 100, reps: 7, date: '2026-01-12' }),
      set({ loadKg: 110, reps: 3, date: '2026-01-19' }),
    ]);
    expect(r.heaviest).toEqual({ value: 110, date: '2026-01-19' });
    expect(r.repsAtLoad.get('100')).toEqual({ value: 7, date: '2026-01-12' });
    expect(r.repsAtLoad.get('110')).toEqual({ value: 3, date: '2026-01-19' });
    // 100 x 7 is 123.3 and 110 x 3 is 121, so 100 x 7 is the best.
    expect(r.e1rm?.value).toBeCloseTo(123.333, 2);
    expect(r.e1rm?.date).toBe('2026-01-12');
  });

  it('keeps the date of the first set that reached a record', () => {
    const r = recordsFor([
      set({ loadKg: 100, reps: 5, date: '2026-01-19' }),
      set({ loadKg: 100, reps: 5, date: '2026-01-05' }),
    ]);
    expect(r.heaviest?.date).toBe('2026-01-05');
  });

  it('ignores warm-up sets and sets that were not done, but counts a failure set', () => {
    const r = recordsFor([
      set({ loadKg: 200, reps: 1, kind: 'warmup' }),
      set({ loadKg: 150, reps: 5, done: false }),
      set({ loadKg: 90, reps: 12, kind: 'failure' }),
    ]);
    expect(r.heaviest?.value).toBe(90);
    // 12 reps is outside the 1 to 10 rep range for an estimate.
    expect(r.e1rm).toBeUndefined();
  });

  it('gives no e1RM for sets above 10 reps, and none for a load of 0', () => {
    expect(recordsFor([set({ loadKg: 50, reps: 15 })]).e1rm).toBeUndefined();
    const zero = recordsFor([set({ loadKg: 0, reps: 8 })]);
    expect(zero.heaviest).toBeUndefined();
    expect(zero.e1rm).toBeUndefined();
  });

  it('records bodyweight ladders by level', () => {
    const r = recordsFor([
      set({
        exerciseId: 'rr_pushup',
        loadKg: 0,
        reps: 6,
        ladderLevel: 2,
        date: '2026-01-05',
      }),
      set({
        exerciseId: 'rr_pushup',
        loadKg: 0,
        reps: 8,
        ladderLevel: 2,
        date: '2026-01-12',
      }),
      set({
        exerciseId: 'rr_pushup',
        loadKg: 0,
        reps: 5,
        ladderLevel: 3,
        date: '2026-01-19',
      }),
    ]);
    expect(r.ladderLevel).toEqual({ value: 3, date: '2026-01-19' });
    expect(r.ladderReps.get(2)).toEqual({ value: 8, date: '2026-01-12' });
    expect(r.ladderReps.get(3)).toEqual({ value: 5, date: '2026-01-19' });
    expect(r.heaviest).toBeUndefined();
  });
});

describe('detectPRs', () => {
  const history = [
    set({ loadKg: 100, reps: 5, date: '2026-01-05' }),
    set({ loadKg: 100, reps: 5, date: '2026-01-05' }),
  ];

  it('flags nothing the first time an exercise is done', () => {
    expect(detectPRs([], [set({ loadKg: 100, reps: 5 })])).toEqual([]);
    // A record for another exercise does not count as history.
    expect(
      detectPRs(
        [set({ exerciseId: 'squat', loadKg: 50, reps: 5 })],
        [set({ loadKg: 100, reps: 5 })],
      ),
    ).toEqual([]);
  });

  it('flags a heavier set with the old record', () => {
    const prs = detectPRs(history, [set({ loadKg: 105, reps: 3, date: '2026-01-12' })]);
    const heaviest = prs.find((p) => p.type === 'heaviest');
    expect(heaviest).toMatchObject({
      exerciseId: 'chest_press',
      value: 105,
      previous: 100,
      date: '2026-01-12',
    });
  });

  it('does not flag a tie', () => {
    expect(
      detectPRs(history, [set({ loadKg: 100, reps: 5, date: '2026-01-12' })]),
    ).toEqual([]);
  });

  it('flags more reps at a load that was done before, but not reps at a new load', () => {
    const more = detectPRs(history, [set({ loadKg: 100, reps: 7, date: '2026-01-12' })]);
    expect(more.filter((p) => p.type === 'reps_at_load')).toEqual([
      expect.objectContaining({ value: 7, previous: 5, loadKg: 100 }),
    ]);
    // 7 reps at 100 is also a better estimate.
    expect(more.some((p) => p.type === 'e1rm')).toBe(true);

    const lighter = detectPRs(history, [
      set({ loadKg: 80, reps: 9, date: '2026-01-12' }),
    ]);
    expect(lighter.some((p) => p.type === 'reps_at_load')).toBe(false);
  });

  it('flags a better e1RM without a heavier set', () => {
    // 90 x 10 is 120. The old best is 100 x 5, which is 116.7.
    const prs = detectPRs(history, [set({ loadKg: 90, reps: 10, date: '2026-01-12' })]);
    expect(prs.map((p) => p.type)).toEqual(['e1rm']);
    expect(prs[0].value).toBeCloseTo(120, 5);
    expect(prs[0].previous).toBeCloseTo(116.667, 2);
  });

  it('does not flag a worse e1RM', () => {
    expect(
      detectPRs(history, [set({ loadKg: 90, reps: 8, date: '2026-01-12' })]),
    ).toEqual([]);
  });

  it('ignores warm-up sets and sets that were not done', () => {
    const prs = detectPRs(history, [
      set({ loadKg: 200, reps: 1, kind: 'warmup', date: '2026-01-12' }),
      set({ loadKg: 150, reps: 5, done: false, date: '2026-01-12' }),
    ]);
    expect(prs).toEqual([]);
  });

  it('counts a failure set', () => {
    const prs = detectPRs(history, [
      set({ loadKg: 100, reps: 9, kind: 'failure', date: '2026-01-12' }),
    ]);
    expect(prs.some((p) => p.type === 'reps_at_load' && p.value === 9)).toBe(true);
  });

  it('never compares different exercises, including a gym lift and its home variant', () => {
    const mixed = [
      ...history,
      set({ exerciseId: 'db_bench_press', loadKg: 60, reps: 8, date: '2026-01-06' }),
    ];
    // 70 kg beats the dumbbell record only. The chest press record of 100 is not touched.
    const prs = detectPRs(mixed, [
      set({ exerciseId: 'db_bench_press', loadKg: 70, reps: 8, date: '2026-01-12' }),
    ]);
    expect(prs.every((p) => p.exerciseId === 'db_bench_press')).toBe(true);
    expect(prs.find((p) => p.type === 'heaviest')?.previous).toBe(60);
  });

  it('compares in kg, so a lb set and a kg set compare fairly', () => {
    // 225 lb is 102.06 kg. The history is 100 kg.
    const prs = detectPRs(history, [
      set({ loadKg: 102.06, reps: 3, date: '2026-01-12' }),
    ]);
    expect(prs.some((p) => p.type === 'heaviest')).toBe(true);
    // 220 lb is 99.79 kg, so it is not a record.
    expect(
      detectPRs(history, [set({ loadKg: 99.79, reps: 3, date: '2026-01-12' })]).some(
        (p) => p.type === 'heaviest',
      ),
    ).toBe(false);
  });

  it('flags several records for several exercises in one session', () => {
    const base = [
      set({ loadKg: 100, reps: 5 }),
      set({ exerciseId: 'squat', loadKg: 150, reps: 5 }),
    ];
    const prs = detectPRs(base, [
      set({ loadKg: 105, reps: 5, date: '2026-01-12' }),
      set({ exerciseId: 'squat', loadKg: 155, reps: 5, date: '2026-01-12' }),
    ]);
    expect([...new Set(prs.map((p) => p.exerciseId))].sort()).toEqual([
      'chest_press',
      'squat',
    ]);
  });

  it('flags a higher ladder level and more reps at a level done before', () => {
    const hist = [
      set({
        exerciseId: 'rr_pushup',
        loadKg: 0,
        reps: 8,
        ladderLevel: 2,
        date: '2026-01-05',
      }),
    ];
    const up = detectPRs(hist, [
      set({
        exerciseId: 'rr_pushup',
        loadKg: 0,
        reps: 5,
        ladderLevel: 3,
        date: '2026-01-12',
      }),
    ]);
    expect(up).toEqual([
      expect.objectContaining({ type: 'ladder_level', value: 3, previous: 2 }),
    ]);

    const more = detectPRs(hist, [
      set({
        exerciseId: 'rr_pushup',
        loadKg: 0,
        reps: 9,
        ladderLevel: 2,
        date: '2026-01-12',
      }),
    ]);
    expect(more).toEqual([
      expect.objectContaining({ type: 'ladder_reps', value: 9, level: 2, previous: 8 }),
    ]);
  });
});

describe('weeklySetsPerMuscle (TRAINING_RULES 3)', () => {
  const catalog = {
    chest_press: { primaryMuscles: ['chest', 'triceps', 'front_delts'] },
    biceps_curl: { primaryMuscles: ['biceps'] },
  };

  it('counts a working set once for each primary muscle', () => {
    const counts = weeklySetsPerMuscle(
      [
        { exerciseId: 'chest_press', kind: 'working', done: true },
        { exerciseId: 'chest_press', kind: 'working', done: true },
        { exerciseId: 'biceps_curl', kind: 'working', done: true },
      ],
      catalog,
    );
    expect(counts).toEqual({ chest: 2, triceps: 2, front_delts: 2, biceps: 1 });
  });

  it('counts a failure set, and skips warm-ups, sets not done and unknown exercises', () => {
    const counts = weeklySetsPerMuscle(
      [
        { exerciseId: 'chest_press', kind: 'failure', done: true },
        { exerciseId: 'chest_press', kind: 'warmup', done: true },
        { exerciseId: 'chest_press', kind: 'working', done: false },
        { exerciseId: 'mystery', kind: 'working', done: true },
      ],
      catalog,
    );
    expect(counts).toEqual({ chest: 1, triceps: 1, front_delts: 1 });
  });

  it('is empty with no sets', () => {
    expect(weeklySetsPerMuscle([], catalog)).toEqual({});
  });
});
