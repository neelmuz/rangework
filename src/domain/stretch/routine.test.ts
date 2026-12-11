import { LONG_LOOKUP, SEED_LOOKUP, SEED_POOLS } from '../../test/stretchFixtures';
import {
  HOLD_SECS,
  LONG_SESSION_SECS,
  QUICK_HOLD_SECS,
  QUICK_REGIONS,
  effectiveWarmupSecs,
  generatePairedRoutine,
  generateQuickFullBody,
  generateRoutine,
  isLongSession,
  pickIds,
  stretchCountFor,
  totalSeconds,
  type ExerciseLookup,
  type RoutineRow,
  type SessionMinutes,
} from './routine';

const MINUTES: SessionMinutes[] = [10, 15, 20];

describe('session length', () => {
  it('gives 3, 4 and 5 stretches for 10, 15 and 20 minutes', () => {
    expect(MINUTES.map(stretchCountFor)).toEqual([3, 4, 5]);
  });

  it.each([
    [0, 0],
    [59, 0],
    [60, 60],
    [90, 60],
    [180, 180],
    [300, 300],
    [600, 300], // never above 5 warm-up steps
    [-30, 0],
  ])('warm-up of %i s runs %i s', (setting, actual) => {
    expect(effectiveWarmupSecs(setting)).toBe(actual);
  });
});

describe('totalSeconds', () => {
  const rows: RoutineRow[] = [
    { id: 'lunge', secs: 30, rest: 0, rounds: 2, sides: ['Left', 'Right'] },
    { id: 'hinge', secs: 60, rest: 0, rounds: 1, sides: ['Both'] },
  ];

  it('adds the warm-up and every hold, round and side', () => {
    expect(totalSeconds(rows, 300)).toBe(300 + 30 * 2 * 2 + 60);
    expect(totalSeconds(rows, 0)).toBe(180);
    expect(totalSeconds([], 180)).toBe(180);
  });

  it('warns above 1200 s', () => {
    expect(isLongSession(LONG_SESSION_SECS)).toBe(false);
    expect(isLongSession(LONG_SESSION_SECS + 1)).toBe(true);
  });
});

describe('pickIds', () => {
  const pools = [
    ['a', 'b', 'c', 'd'],
    ['b', 'e', 'f', 'g'],
    ['h', 'i', 'j', 'k'],
    ['l', 'm', 'n', 'o'],
  ];

  it('takes the first ids of the band pool', () => {
    expect(pickIds(pools, 2, 3)).toEqual(['h', 'i', 'j']);
    expect(pickIds(pools, 0, 4)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('fills from easier bands first, without repeats', () => {
    expect(pickIds(pools, 1, 5)).toEqual(['b', 'e', 'f', 'g', 'a']);
    expect(pickIds(pools, 2, 5)).toEqual(['h', 'i', 'j', 'k', 'b']);
  });

  it('uses harder bands only when it has to', () => {
    expect(pickIds(pools, 0, 6)).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
  });

  it('returns what exists when the count is too large', () => {
    expect(pickIds([['a'], []], 0, 5)).toEqual(['a']);
  });
});

describe('generateRoutine with the seed library', () => {
  const regions = [0, 1, 2, 3, 4, 5, 6];
  const bands = [0, 1, 2, 3];

  for (const minutes of MINUTES) {
    it(`builds a valid routine for every region and band at ${minutes} minutes`, () => {
      for (const region of regions) {
        for (const band of bands) {
          const rows = generateRoutine({
            band,
            minutes,
            warmupSec: 300,
            pools: SEED_POOLS[region],
            exercises: SEED_LOOKUP,
          });
          const label = `region ${region} band ${band}`;
          expect(rows, label).toHaveLength(stretchCountFor(minutes));
          expect(new Set(rows.map((r) => r.id)).size, label).toBe(rows.length);
          for (const row of rows) {
            const ex = SEED_LOOKUP[row.id];
            expect(row.rounds, label).toBe(2);
            expect(row.rest, label).toBe(0);
            expect(row.sides, label).toEqual(ex.sides);
            expect(row.secs, label).toBeGreaterThanOrEqual(5);
            if (ex.kind === 'Hold')
              expect(row.secs, label).toBeLessThanOrEqual(HOLD_SECS[band]);
            else expect(row.secs, label).toBeLessThanOrEqual(ex.secs);
          }
          // Fits the session length unless every hold is already at the 30 s floor.
          const total = totalSeconds(rows, 300);
          expect(total <= minutes * 60 || rows.every((r) => r.secs <= 30), label).toBe(
            true,
          );
        }
      }
    });
  }

  it('uses the band to set hold seconds', () => {
    const at = (band: number) =>
      generateRoutine({
        band,
        minutes: 20,
        warmupSec: 0,
        pools: [
          ['lunge', 'ham', 'quad', 'calf'],
          ['lunge', 'ham', 'quad', 'calf'],
          ['lunge', 'ham', 'quad', 'calf'],
          ['lunge', 'ham', 'quad', 'calf'],
        ],
        exercises: SEED_LOOKUP,
      }).map((r) => r.secs);
    expect(at(0)[0]).toBe(30);
    expect(at(1)[0]).toBe(30);
    expect(at(2)[0]).toBe(40);
    expect(at(3)[0]).toBe(45);
  });

  it('keeps dynamic stretches at their own seconds', () => {
    const rows = generateRoutine({
      band: 3,
      minutes: 20,
      warmupSec: 0,
      pools: [[], [], [], ['catcow', 'lunge']],
      exercises: SEED_LOOKUP,
    });
    expect(rows[0]).toMatchObject({ id: 'catcow', secs: 40 });
    expect(rows[1]).toMatchObject({ id: 'lunge', secs: 45 });
  });

  it('gives a longer session more stretches from the same region', () => {
    const make = (minutes: SessionMinutes) =>
      generateRoutine({
        band: 0,
        minutes,
        warmupSec: 300,
        pools: SEED_POOLS[0],
        exercises: SEED_LOOKUP,
      }).map((r) => r.id);
    const ten = make(10);
    const twenty = make(20);
    expect(ten).toHaveLength(3);
    expect(twenty).toHaveLength(5);
    expect(twenty.slice(0, 3)).toEqual(ten);
  });

  it('leaves more room when the warm-up is shorter', () => {
    const rows = (warmupSec: number) =>
      generateRoutine({
        band: 3,
        minutes: 15,
        warmupSec,
        pools: [[], [], [], ['lunge', 'ham', 'quad', 'calf']],
        exercises: SEED_LOOKUP,
      }).map((r) => r.secs);
    expect(rows(0)).toEqual([45, 45, 45, 45]);
    expect(rows(300)[0]).toBeLessThan(45);
  });
});

describe('time cap rule (legacy generateDay)', () => {
  const pools = [[], [], [], ['a', 'b', 'c', 'd', 'e']];

  it('takes 5 s at a time from the first long row until the routine fits', () => {
    // 4 rows x 45 s x 2 rounds x 2 sides = 720, plus 300 warm-up = 1020. The cap is 900.
    const rows = generateRoutine({
      band: 3,
      minutes: 15,
      warmupSec: 300,
      pools,
      exercises: LONG_LOOKUP,
    });
    expect(rows.map((r) => r.secs)).toEqual([30, 30, 45, 45]);
    expect(totalSeconds(rows, 300)).toBe(900);
  });

  it('stops at 30 s when it still does not fit', () => {
    const rows = generateRoutine({
      band: 3,
      minutes: 10,
      warmupSec: 300,
      pools,
      exercises: LONG_LOOKUP,
    });
    expect(rows.map((r) => r.secs)).toEqual([30, 30, 30]);
    expect(totalSeconds(rows, 300)).toBeGreaterThan(600);
  });

  it('does not trim a routine that already fits', () => {
    const rows = generateRoutine({
      band: 3,
      minutes: 20,
      warmupSec: 300,
      pools,
      exercises: LONG_LOOKUP,
    });
    // 5 rows x 45 x 4 = 900 + 300 = 1200, exactly the cap.
    expect(rows.map((r) => r.secs)).toEqual([45, 45, 45, 45, 45]);
  });

  it('rejects an unknown stretch id', () => {
    expect(() =>
      generateRoutine({
        band: 0,
        minutes: 10,
        warmupSec: 0,
        pools: [['nope']],
        exercises: SEED_LOOKUP,
      }),
    ).toThrow('Unknown stretch: nope');
  });
});

describe('generateQuickFullBody', () => {
  it('takes the first stretch of five regions with short holds and one round', () => {
    const rows = generateQuickFullBody({
      pools: SEED_POOLS,
      bandOf: () => 0,
      exercises: SEED_LOOKUP,
    });
    expect(rows.map((r) => r.id)).toEqual(
      QUICK_REGIONS.map((region) => SEED_POOLS[region][0][0]),
    );
    expect(rows).toHaveLength(5);
    for (const row of rows) {
      expect(row.rounds).toBe(1);
      const ex = SEED_LOOKUP[row.id];
      expect(row.secs).toBe(ex.kind === 'Dynamic' ? ex.secs : QUICK_HOLD_SECS);
    }
  });

  it('follows each region band', () => {
    const rows = generateQuickFullBody({
      pools: SEED_POOLS,
      bandOf: (region) => (region === 0 ? 3 : 0),
      exercises: SEED_LOOKUP,
    });
    expect(rows[0].id).toBe(SEED_POOLS[0][3][0]);
    expect(rows[1].id).toBe(SEED_POOLS[1][0][0]);
  });

  it('stays short: about five minutes with the default warm-up', () => {
    const rows = generateQuickFullBody({
      pools: SEED_POOLS,
      bandOf: () => 0,
      exercises: SEED_LOOKUP,
    });
    expect(totalSeconds(rows, 300)).toBeLessThan(600);
  });
});

describe('generatePairedRoutine', () => {
  const exercises: ExerciseLookup = Object.fromEntries(
    ['q1', 'q2', 'h1', 'h2', 'g1', 'c1', 'b1', 'dyn'].map((id) => [
      id,
      { name: id, kind: id === 'dyn' ? 'Dynamic' : 'Hold', secs: 30, sides: ['Both'] },
    ]),
  );
  const cand = (id: string, muscles: string[], level = 0, region = 0) => ({
    id,
    muscles,
    level,
    region,
  });
  const candidates = [
    cand('q1', ['quads']),
    cand('q2', ['quads', 'glutes']),
    cand('h1', ['hamstrings', 'calves'], 0, 1),
    cand('h2', ['hamstrings'], 1, 1),
    cand('g1', ['glutes'], 0, 5),
    cand('c1', ['calves'], 0, 6),
    cand('b1', ['biceps'], 0, 2),
    cand('dyn', ['quads']),
  ];
  const base = { minutes: 10 as const, warmupSec: 300, candidates, bandOf: () => 0, exercises };

  it('covers every lifted group first, so a legs day gives hip and posterior-leg stretches', () => {
    const rows = generatePairedRoutine({
      ...base,
      groups: ['quads', 'hamstrings', 'glutes', 'calves'],
    });
    const ids = rows.map((r) => r.id);
    expect(ids).toEqual(['h1', 'q2', 'c1']);
    expect(ids).not.toContain('b1');
    expect(ids).not.toContain('dyn');
  });

  it('prefers the level closest to the band when coverage ties', () => {
    const low = generatePairedRoutine({ ...base, groups: ['hamstrings'], candidates: [cand('h1', ['hamstrings']), cand('h2', ['hamstrings'], 1)] });
    expect(low[0].id).toBe('h1');
    const high = generatePairedRoutine({
      ...base,
      groups: ['hamstrings'],
      candidates: [cand('h1', ['hamstrings']), cand('h2', ['hamstrings'], 1)],
      bandOf: () => 1,
    });
    expect(high[0].id).toBe('h2');
  });

  it('returns nothing for groups no stretch covers, and fits the session length', () => {
    expect(generatePairedRoutine({ ...base, groups: ['abs'] })).toEqual([]);
    const rows = generatePairedRoutine({ ...base, groups: ['quads', 'hamstrings', 'glutes', 'calves'], bandOf: () => 3 });
    expect(totalSeconds(rows, 300)).toBeLessThanOrEqual(600);
  });
});
