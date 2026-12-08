import { countWorkSets, secondsBetween, volumeKg } from './summary';

const set = (
  over: Partial<{
    kind: 'warmup' | 'working' | 'failure';
    done: boolean;
    reps: number;
    loadKg: number;
  }>,
) => ({
  kind: 'working' as const,
  done: true,
  reps: 10,
  loadKg: 50,
  ...over,
});

describe('countWorkSets', () => {
  it('counts working and failure sets that were done', () => {
    expect(
      countWorkSets([
        set({}),
        set({ kind: 'failure' }),
        set({ kind: 'warmup' }),
        set({ done: false }),
      ]),
    ).toBe(2);
    expect(countWorkSets([])).toBe(0);
  });
});

describe('volumeKg', () => {
  it('adds load times reps over the sets that count', () => {
    expect(volumeKg([set({ reps: 10, loadKg: 50 }), set({ reps: 8, loadKg: 60 })])).toBe(
      980,
    );
  });

  it('counts a failure set and skips warm-ups and sets not done', () => {
    expect(
      volumeKg([
        set({ reps: 5, loadKg: 100, kind: 'failure' }),
        set({ reps: 8, loadKg: 20, kind: 'warmup' }),
        set({ reps: 10, loadKg: 100, done: false }),
      ]),
    ).toBe(500);
  });

  it('adds nothing for bodyweight sets', () => {
    expect(volumeKg([set({ loadKg: 0, reps: 20 })])).toBe(0);
    expect(volumeKg([])).toBe(0);
  });
});

describe('secondsBetween', () => {
  it('gives whole seconds', () => {
    expect(secondsBetween('2026-01-05T09:00:00.000Z', '2026-01-05T09:48:30.400Z')).toBe(
      2910,
    );
  });

  it('is never negative, and 0 for a bad date', () => {
    expect(secondsBetween('2026-01-05T10:00:00.000Z', '2026-01-05T09:00:00.000Z')).toBe(
      0,
    );
    expect(secondsBetween('nope', '2026-01-05T09:00:00.000Z')).toBe(0);
  });
});
