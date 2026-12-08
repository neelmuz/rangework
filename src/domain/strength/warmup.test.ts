import { warmupSets } from './warmup';

describe('warmupSets (TRAINING_RULES 4.5)', () => {
  it.each([
    // working load, lightest, increment, expected sets
    [
      200,
      45,
      10,
      [
        [45, 8],
        [100, 5],
        [140, 3],
        [170, 1],
      ],
    ],
    [
      135,
      45,
      5,
      [
        [45, 8],
        [70, 5],
        [95, 3],
        [115, 1],
      ],
    ], // 67.5 rounds up to 70
    [
      95,
      45,
      5,
      [
        [45, 8],
        [50, 5],
        [65, 3],
        [80, 1],
      ],
    ],
    [
      100,
      20,
      5,
      [
        [20, 8],
        [50, 5],
        [70, 3],
        [85, 1],
      ],
    ], // kilograms
    [
      40,
      5,
      5,
      [
        [5, 8],
        [20, 5],
        [30, 3],
        [35, 1],
      ],
    ], // a dumbbell lift
  ] as const)('%f from a %f start at jump %f', (working, lightest, inc, expected) => {
    expect(warmupSets(working, lightest, inc).map((s) => [s.load, s.reps])).toEqual(
      expected,
    );
  });

  it('skips steps below the lightest load', () => {
    // 50 percent of 60 is 30 and 70 percent is 42. Both are under the 45 lb bar.
    expect(warmupSets(60, 45, 5).map((s) => [s.load, s.reps])).toEqual([
      [45, 8],
      [50, 1],
    ]);
  });

  it('skips a step that repeats the one before it', () => {
    // 85 percent of 50 is 42.5, which rounds to the 45 lb bar that is already there.
    expect(warmupSets(50, 45, 5).map((s) => [s.load, s.reps])).toEqual([[45, 8]]);
  });

  it('gives no warm-up when the working load is the bar or lighter', () => {
    expect(warmupSets(45, 45, 5)).toEqual([]);
    expect(warmupSets(40, 45, 5)).toEqual([]);
  });

  it('never reaches the working load', () => {
    for (const working of [50, 55, 60, 65, 70, 100, 135, 225, 315]) {
      const sets = warmupSets(working, 45, 5);
      expect(sets.every((s) => s.load < working)).toBe(true);
      // Loads go up and never repeat.
      expect(sets.map((s) => s.load)).toEqual(
        [...new Set(sets.map((s) => s.load))].sort((a, b) => a - b),
      );
    }
  });

  it('keeps every load on the increment grid, apart from the lightest load', () => {
    for (const working of [135, 185, 225, 275]) {
      for (const s of warmupSets(working, 45, 10).slice(1)) expect(s.load % 10).toBe(0);
    }
  });

  it('ends with a single rep, and reps go down as loads go up', () => {
    const sets = warmupSets(300, 45, 5);
    expect(sets.at(-1)?.reps).toBe(1);
    expect(sets.map((s) => s.reps)).toEqual([8, 5, 3, 1]);
  });

  it('rejects an increment of 0', () => {
    expect(warmupSets(200, 45, 0)).toEqual([]);
  });
});
