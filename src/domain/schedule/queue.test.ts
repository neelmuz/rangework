import {
  LIFT_QUEUE,
  MAX_CYCLE,
  buildStretchQueue,
  nextInQueue,
  nextUncovered,
  upcoming,
} from './queue';

const adjacentTwins = (q: number[]) => q.some((v, i) => v === q[(i + 1) % q.length]);

describe('buildStretchQueue (SPEC 4)', () => {
  it('is the 7 regions in order with no goals', () => {
    expect(buildStretchQueue([])).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it.each([
    [[0], [0, 1, 2, 3, 0, 4, 5, 6]],
    [[4], [0, 4, 1, 2, 3, 4, 5, 6]],
    [[6], [0, 1, 2, 6, 3, 4, 5, 6]],
  ])('doubles one goal region: %j', (goals, expected) => {
    expect(buildStretchQueue(goals)).toEqual(expected);
  });

  it('gives every goal region exactly two turns and every other region one', () => {
    const regions = [0, 1, 2, 3, 4, 5, 6];
    const sets: number[][] = [[], ...regions.map((r) => [r])];
    for (const a of regions) for (const b of regions) if (a < b) sets.push([a, b]);
    for (const goals of sets) {
      const q = buildStretchQueue(goals);
      expect(q.length, JSON.stringify(goals)).toBe(7 + goals.length);
      for (const r of regions) {
        expect(q.filter((x) => x === r).length, `${r} in ${JSON.stringify(goals)}`).toBe(
          goals.includes(r) ? 2 : 1,
        );
      }
    }
  });

  it('never puts a region next to its twin, including across the wrap', () => {
    const regions = [0, 1, 2, 3, 4, 5, 6];
    for (const a of regions) {
      expect(adjacentTwins(buildStretchQueue([a])), `goal ${a}`).toBe(false);
      for (const b of regions) {
        if (a !== b)
          expect(adjacentTwins(buildStretchQueue([a, b])), `goals ${a},${b}`).toBe(false);
      }
    }
  });

  it('caps the cycle at 9: only the first two goals are doubled', () => {
    const q = buildStretchQueue([1, 2, 3, 4]);
    expect(q).toHaveLength(MAX_CYCLE);
    expect(q.filter((r) => r === 1)).toHaveLength(2);
    expect(q.filter((r) => r === 2)).toHaveLength(2);
    expect(q.filter((r) => r === 3)).toHaveLength(1);
    expect(q.filter((r) => r === 4)).toHaveLength(1);
  });

  it('ignores repeated, unknown and fractional goals', () => {
    expect(buildStretchQueue([1, 1, 1])).toHaveLength(8);
    expect(buildStretchQueue([9, -1, 2.5, 7])).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(buildStretchQueue([1, 9, 1, 3])).toHaveLength(9);
  });

  it('does not change the list it is given', () => {
    const goals = [4, 2];
    buildStretchQueue(goals);
    expect(goals).toEqual([4, 2]);
  });
});

describe('nextInQueue', () => {
  const regions = buildStretchQueue([]);

  it('starts at the first item when nothing was done', () => {
    expect(nextInQueue(regions, [])).toBe(0);
    expect(nextInQueue(LIFT_QUEUE, [])).toBe('push');
  });

  it('follows the last thing done and wraps', () => {
    expect(nextInQueue(regions, [0])).toBe(1);
    expect(nextInQueue(regions, [0, 1, 2])).toBe(3);
    expect(nextInQueue(regions, [6])).toBe(0);
    expect(nextInQueue(regions, [0, 1, 2, 3, 4, 5, 6])).toBe(0);
    expect(nextInQueue(regions, [0, 1, 2, 3, 4, 5, 6, 0, 1])).toBe(2);
  });

  it('cycles the lift queue Push, Legs, Pull', () => {
    expect(LIFT_QUEUE).toEqual(['push', 'legs', 'pull']);
    expect(nextInQueue(LIFT_QUEUE, ['push'])).toBe('legs');
    expect(nextInQueue(LIFT_QUEUE, ['push', 'legs'])).toBe('pull');
    expect(nextInQueue(LIFT_QUEUE, ['push', 'legs', 'pull'])).toBe('push');
  });

  it('never skips an item because days were missed: only what was done counts', () => {
    // Three weeks pass with one Push session. The next session is still Legs.
    expect(nextInQueue(LIFT_QUEUE, ['push'])).toBe('legs');
    // A week of nothing at all changes nothing.
    expect(nextInQueue(LIFT_QUEUE, [])).toBe('push');
  });

  it('continues from an item picked by hand', () => {
    // The user chose Pull when Legs was next. The queue goes on from Pull.
    expect(nextInQueue(LIFT_QUEUE, ['push', 'pull'])).toBe('push');
    expect(nextInQueue(LIFT_QUEUE, ['legs'])).toBe('pull');
    expect(nextInQueue(regions, [0, 4])).toBe(5);
  });

  it('finds the right turn of a region that appears twice', () => {
    const q = buildStretchQueue([4]); // 0, 4, 1, 2, 3, 4, 5, 6
    expect(nextInQueue(q, [0])).toBe(4);
    expect(nextInQueue(q, [0, 4])).toBe(1);
    expect(nextInQueue(q, [0, 4, 1, 2, 3])).toBe(4);
    expect(nextInQueue(q, [0, 4, 1, 2, 3, 4])).toBe(5);
    expect(nextInQueue(q, [4])).toBe(1); // the first 4
    expect(nextInQueue(q, [4, 4])).toBe(5); // the first, then the second
    expect(nextInQueue(q, [3])).toBe(4); // the second 4 comes next
    expect(nextInQueue(q, [6])).toBe(0);
  });

  it('gives each region its two turns over a full goal rotation', () => {
    const q = buildStretchQueue([4, 2]);
    const done: number[] = [];
    for (let i = 0; i < q.length; i++) done.push(nextInQueue(q, done));
    expect(done).toEqual(q);
    expect(done.filter((r) => r === 4)).toHaveLength(2);
    // And it repeats.
    expect(nextInQueue(q, done)).toBe(q[0]);
  });

  it('ignores items that are not in the queue', () => {
    expect(nextInQueue(LIFT_QUEUE, ['push', 'swimming' as never])).toBe('legs');
    expect(nextInQueue(regions, [3, 42])).toBe(4);
  });

  it('refuses an empty queue', () => {
    expect(() => nextInQueue([], [])).toThrow('The queue is empty');
  });

  it('does not change the history it is given', () => {
    const done = [0, 1];
    nextInQueue(regions, done);
    expect(done).toEqual([0, 1]);
  });
});

describe('upcoming', () => {
  it('lists the next items as the rotation hands them out', () => {
    expect(upcoming(LIFT_QUEUE, ['push'], 4)).toEqual(['legs', 'pull', 'push', 'legs']);
    expect(upcoming(buildStretchQueue([]), [5], 3)).toEqual([6, 0, 1]);
    expect(upcoming(LIFT_QUEUE, [], 0)).toEqual([]);
  });
});

describe('nextUncovered', () => {
  const queue = buildStretchQueue([]);

  it('is the plain next item when nothing is covered', () => {
    expect(nextUncovered(queue, [], new Set())).toBe(nextInQueue(queue, []));
    expect(nextUncovered(queue, [0, 1], new Set())).toBe(2);
  });

  it('skips regions that three lift days of paired cool-downs covered', () => {
    // Hips (0), posterior legs (1) and ankles (6) were worked after three leg-heavy lifts.
    const covered = new Set([0, 1, 6]);
    expect(nextUncovered(queue, [], covered)).toBe(2);
    expect(nextUncovered(queue, [2], covered)).toBe(3);
    expect(nextUncovered(queue, [5], covered)).toBe(2);
  });

  it('wraps around the queue and falls back when every item is covered', () => {
    expect(nextUncovered(queue, [4], new Set([5, 6, 0, 1]))).toBe(2);
    expect(nextUncovered(queue, [1], new Set(queue))).toBe(2);
  });
});

describe('nextUncovered with a goal-doubled queue', () => {
  it('skips every copy of a covered goal region', () => {
    const queue = buildStretchQueue([0]); // 0, 1, 2, 3, 0, 4, 5, 6
    expect(queue.filter((r) => r === 0)).toHaveLength(2);
    expect(nextUncovered(queue, [], new Set([0]))).toBe(1);
    expect(nextUncovered(queue, [3], new Set([0, 4]))).toBe(5);
    expect(nextUncovered(queue, [6], new Set([0]))).toBe(1);
  });
});
