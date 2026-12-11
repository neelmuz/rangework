import {
  INJURY_LOAD_FACTOR,
  NO_INJURIES,
  keptFlagged,
  reviewDue,
  flagsOf,
  nearestStretch,
  scaledLoad,
  type StretchAlternative,
} from './injury';
import { pickExercises, pickFinisher, type PickExercise } from './strength/picker';
import {
  generatePairedRoutine,
  generateQuickFullBody,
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
    // A small load keeps one step, so it never becomes zero.
    expect(scaledLoad(7, 5)).toBe(5);
    expect(scaledLoad(5, 5)).toBe(5);
    expect(scaledLoad(1, 0.1)).toBe(0.5);
    expect(scaledLoad(0.7, 0.1)).toBe(0.3);
    expect(scaledLoad(-5, 5)).toBe(0);
    expect(scaledLoad(Number.NaN, 5)).toBe(0);
    expect(scaledLoad(100, 0)).toBe(50);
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
    expect(rows.map((r) => r.id)).not.toContain('a');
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

describe('more picker cases', () => {
  const home = (id: string, muscle: string, alts: string[] = []): PickExercise =>
    ({ id, focus: 'push', primaryMuscles: [muscle], location: 'both', homeAlternatives: alts, kind: 'compound', equipment: ['bodyweight'] }) as unknown as PickExercise;
  const gym = (id: string, muscle: string, alts: string[]): PickExercise =>
    ({ id, focus: 'push', primaryMuscles: [muscle], location: 'gym', homeAlternatives: alts, kind: 'compound', equipment: ['barbell'] }) as unknown as PickExercise;

  it('fills the count with flagged lifts when there are too few others', () => {
    const catalog = [lift('a', 'chest'), lift('b', 'chest'), lift('c', 'chest'), lift('d', 'chest')];
    const ids = pickExercises({ focus: 'push', location: 'gym', count: 4, catalog, lastDone: {}, injured: new Set(['a']) }).map((e) => e.id);
    expect(ids).toHaveLength(4);
    expect(ids).toContain('a');
    const three = pickExercises({ focus: 'push', location: 'gym', count: 3, catalog, lastDone: {}, injured: new Set(['a']) }).map((e) => e.id);
    expect(three).not.toContain('a');
  });

  it('drops a flagged favorite when a healthy lift of its group exists', () => {
    const catalog = [lift('a', 'chest'), lift('b', 'chest')];
    const ids = pickExercises({ focus: 'push', location: 'gym', count: 1, catalog, lastDone: {}, favorites: new Set(['a']), injured: new Set(['a']) }).map((e) => e.id);
    expect(ids).toEqual(['b']);
  });

  it('home mode takes the next fitting alternative when the first is flagged', () => {
    const catalog = [gym('bench', 'chest', ['pushup', 'dip']), home('pushup', 'chest'), home('dip', 'chest')];
    const ids = pickExercises({ focus: 'push', location: 'home', count: 1, catalog, lastDone: {}, injured: new Set(['pushup']) }).map((e) => e.id);
    expect(ids).toEqual(['dip']);
    const only = pickExercises({ focus: 'push', location: 'home', count: 1, catalog, lastDone: {}, injured: new Set(['pushup', 'dip']) }).map((e) => e.id);
    expect(only).toEqual(['pushup']);
  });

  it('a finisher swaps a flagged move for a sibling that can really be used', () => {
    const core = (id: string, muscle: string): PickExercise =>
      ({ id, focus: 'core', primaryMuscles: [muscle], location: 'gym', homeAlternatives: [], kind: 'isolation', equipment: ['cable'] }) as unknown as PickExercise;
    const catalog = [core('crunch', 'abs'), core('cable_crunch', 'abs'), core('twist', 'obliques')];
    const ids = pickFinisher({ location: 'gym', catalog, lastDone: {}, injured: new Set(['crunch']) }, new Set(['cable_crunch'])).map((e) => e.id);
    expect(ids).toContain('crunch');
    expect(ids).not.toContain('cable_crunch');
  });

  it('ignores an exercise with no known muscle group', () => {
    const odd = { ...lift('odd', 'mystery') } as PickExercise;
    expect(() => pickExercises({ focus: 'push', location: 'gym', count: 2, catalog: [odd, lift('a', 'chest')], lastDone: {}, injured: new Set(['odd']) })).not.toThrow();
  });
});

describe('quick routine, helpers and review dates', () => {
  const exercises: ExerciseLookup = Object.fromEntries(
    ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => [id, { name: id, kind: 'Hold' as const, secs: 30, sides: ['Both'] }]),
  );
  it('uses the first unflagged stretch of each region pool', () => {
    const pools = [0, 1, 2, 3, 4, 5, 6].map(() => [['a', 'b'], ['a', 'b'], ['a', 'b'], ['a', 'b']]);
    const plain = generateQuickFullBody({ pools, bandOf: () => 0, exercises });
    expect(plain.every((r) => r.id === 'a')).toBe(true);
    const swapped = generateQuickFullBody({ pools, bandOf: () => 0, exercises, injured: new Set(['a']) });
    expect(swapped.every((r) => r.id === 'b')).toBe(true);
    const stuck = generateQuickFullBody({ pools: [0, 1, 2, 3, 4, 5, 6].map(() => [['a'], ['a'], ['a'], ['a']]), bandOf: () => 0, exercises, injured: new Set(['a']) });
    expect(stuck.every((r) => r.id === 'a')).toBe(true);
  });

  it('lists the kept flagged ids and the flags due for review', () => {
    expect(keptFlagged(['a', 'b', 'c'], new Set(['b', 'z']))).toEqual(['b']);
    const due = reviewDue(
      [
        { id: 'lift:x', reviewOn: '2026-12-10' },
        { id: 'lift:y' },
        { id: 'stretch:z', reviewOn: '2026-12-01' },
        { id: 'lift:w', reviewOn: '2026-12-20' },
      ],
      '2026-12-10',
    );
    expect(due.map((d) => d.id)).toEqual(['stretch:z', 'lift:x']);
  });
});
