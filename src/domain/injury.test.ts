import {
  INJURY_LOAD_FACTOR,
  NO_INJURIES,
  flagsOf,
  nearestStretch,
  scaledLoad,
  type StretchAlternative,
} from './injury';
import { pickExercises, type PickExercise } from './strength/picker';
import {
  generatePairedRoutine,
  generateRoutine,
  pickIds,
  type ExerciseLookup,
} from './stretch/routine';

describe('flagsOf and scaledLoad', () => {
  it('splits flags by kind', () => {
    const f = flagsOf([
      { kind: 'lift', itemId: 'squat' },
      { kind: 'stretch', itemId: 'ham' },
    ]);
    expect([...f.lift]).toEqual(['squat']);
    expect([...f.stretch]).toEqual(['ham']);
    expect(NO_INJURIES.lift.size).toBe(0);
  });

  it('halves a load and rounds down to the step', () => {
    expect(INJURY_LOAD_FACTOR).toBe(0.5);
    expect(scaledLoad(135, 5)).toBe(65);
    expect(scaledLoad(100, 5)).toBe(50);
    expect(scaledLoad(20, 2.5)).toBe(10);
    expect(scaledLoad(0, 5)).toBe(0);
    expect(scaledLoad(7, 5)).toBe(0);
  });
});

const lift = (id: string, muscle: string, kind: 'compound' | 'isolation' = 'compound'): PickExercise =>
  ({
    id,
    focus: 'push',
    primaryMuscles: [muscle],
    location: 'gym',
    homeAlternatives: [],
    kind,
    equipment: ['barbell'],
  }) as unknown as PickExercise;

describe('picker with injuries', () => {
  const catalog = [
    lift('bench', 'chest'),
    lift('db_press', 'chest'),
    lift('fly', 'chest', 'isolation'),
    lift('ohp', 'front_delts'),
  ];
  const base = { focus: 'push' as const, location: 'gym' as const, count: 3, catalog, lastDone: {} };

  it('swaps a flagged lift for another of the same group', () => {
    const ids = pickExercises({ ...base, injured: new Set(['bench']) }).map((e) => e.id);
    expect(ids).not.toContain('bench');
    expect(ids).toContain('db_press');
  });

  it('keeps a flagged lift when it is the only one of its group', () => {
    const ids = pickExercises({
      ...base,
      groups: ['chest', 'shoulders'],
      injured: new Set(['ohp', 'bench']),
    }).map((e) => e.id);
    expect(ids).toContain('ohp');
    expect(ids).not.toContain('bench');
  });

  it('keeps every flagged lift of a group when all of them are flagged', () => {
    const ids = pickExercises({
      ...base,
      count: 4,
      injured: new Set(['bench', 'db_press', 'fly']),
    }).map((e) => e.id);
    expect(ids).toEqual(expect.arrayContaining(['bench', 'db_press', 'fly']));
  });

  it('changes nothing without flags', () => {
    expect(pickExercises({ ...base, injured: new Set() })).toEqual(pickExercises(base));
  });
});

describe('stretch routines with injuries', () => {
  const pools = [['a', 'b', 'c', 'd'], ['e'], [], []];
  const exercises: ExerciseLookup = Object.fromEntries(
    'abcdefgh'.split('').map((id) => [id, { name: id, kind: 'Hold' as const, secs: 30, sides: ['Both'] }]),
  );

  it('skips a flagged stretch when the region has others', () => {
    expect(pickIds(pools, 0, 3, new Set(['a']))).toEqual(['b', 'c', 'd']);
  });

  it('brings a flagged stretch back only when there are too few others', () => {
    expect(pickIds(pools, 0, 5, new Set(['a']))).toEqual(['b', 'c', 'd', 'e', 'a']);
  });

  it('leaves the routine alone without flags', () => {
    const rows = generateRoutine({ band: 0, minutes: 10, warmupSec: 300, pools, exercises });
    expect(rows.map((r) => r.id)).toEqual(['a', 'b', 'c']);
    const swapped = generateRoutine({ band: 0, minutes: 10, warmupSec: 300, pools, exercises, injured: new Set(['b']) });
    expect(swapped.map((r) => r.id)).toEqual(['a', 'c', 'd']);
  });

  const cand = (id: string, muscles: string[], level = 0) => ({ id, muscles, level, region: 0 });
  const paired = {
    minutes: 10 as const,
    warmupSec: 300,
    bandOf: () => 0,
    exercises,
    candidates: [cand('a', ['hamstrings']), cand('b', ['hamstrings'], 1), cand('c', ['quads'])],
  };

  it('pairs around a flagged stretch when another covers the same group', () => {
    const rows = generatePairedRoutine({ ...paired, groups: ['hamstrings'], injured: new Set(['a']) });
    expect(rows[0].id).toBe('b');
  });

  it('keeps a flagged stretch when it is the only one for a group', () => {
    const rows = generatePairedRoutine({ ...paired, groups: ['quads', 'hamstrings'], injured: new Set(['c']) });
    expect(rows.map((r) => r.id)).toContain('c');
  });
});

describe('nearestStretch', () => {
  const s = (id: string, muscles: string[], level = 0, kind: 'Hold' | 'Dynamic' = 'Hold'): StretchAlternative => ({ id, muscles, kind, level });
  const flagged = s('ham', ['hamstrings', 'calves'], 1);
  const all = [
    flagged,
    s('calf', ['calves']),
    s('ham2', ['hamstrings', 'calves'], 3),
    s('ham3', ['hamstrings', 'calves'], 2),
    s('quad', ['quads']),
    s('dyn', ['hamstrings', 'calves'], 1, 'Dynamic'),
  ];

  it('prefers the most shared groups, then the same kind, then the closest level', () => {
    expect(nearestStretch(flagged, all, NO_INJURIES)?.id).toBe('ham3');
  });

  it('skips flagged and taken stretches', () => {
    expect(nearestStretch(flagged, all, flagsOf([{ kind: 'stretch', itemId: 'ham3' }]))?.id).toBe('ham2');
    expect(nearestStretch(flagged, all, NO_INJURIES, new Set(['ham3', 'ham2']))?.id).toBe('dyn');
  });

  it('returns nothing when no stretch shares a group', () => {
    expect(nearestStretch(s('x', ['abs']), all, NO_INJURIES)).toBeUndefined();
  });
});
