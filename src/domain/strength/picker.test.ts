import { CATALOG, byId } from '../../test/strengthFixtures';
import { STRENGTH_EXERCISES } from '../../data/seed';
import { groupOfMuscle } from './muscles';
import {
  FINISHER_COUNT,
  equipmentFits,
  pickExercises,
  pickFinisher,
  type PickExercise,
  type PickInput,
} from './picker';

const pick = (over: Partial<PickInput> = {}) =>
  pickExercises({
    focus: 'push',
    location: 'gym',
    count: 4,
    catalog: CATALOG,
    lastDone: {},
    ...over,
  });

const ids = (list: PickExercise[]) => list.map((e) => e.id);

describe('equipmentFits', () => {
  const avail = (...keys: string[]) => new Set(keys);

  it('needs every listed piece of equipment, and bodyweight needs none', () => {
    expect(
      equipmentFits({ equipment: ['dumbbell', 'bench'] }, avail('dumbbell', 'bench')),
    ).toBe(true);
    expect(equipmentFits({ equipment: ['dumbbell', 'bench'] }, avail('dumbbell'))).toBe(
      false,
    );
    expect(equipmentFits({ equipment: ['bodyweight'] }, avail())).toBe(true);
    expect(equipmentFits({ equipment: ['bands', 'pullup_bar'] }, avail('bands'))).toBe(
      false,
    );
    expect(equipmentFits({ equipment: [] }, avail())).toBe(true);
  });
});

describe('gym sessions', () => {
  it('proposes 4 exercises: two compounds first, then isolation, in the owner order', () => {
    expect(ids(pick())).toEqual([
      'chest_press',
      'overhead_press',
      'triceps_pushdown',
      'overhead_triceps',
    ]);
  });

  it('proposes 3: two compounds and one isolation', () => {
    expect(ids(pick({ count: 3 }))).toEqual([
      'chest_press',
      'overhead_press',
      'triceps_pushdown',
    ]);
  });

  it('lists compounds before isolation, always', () => {
    for (const focus of ['push', 'legs', 'pull'] as const) {
      for (const count of [3, 4]) {
        const list = pick({ focus, count });
        const firstIsolation = list.findIndex((e) => e.kind !== 'compound');
        if (firstIsolation >= 0) {
          expect(list.slice(firstIsolation).every((e) => e.kind !== 'compound')).toBe(
            true,
          );
        }
        expect(list.length).toBe(count);
      }
    }
  });

  it('proposes legs and pull from their own focus', () => {
    expect(ids(pick({ focus: 'legs' }))).toEqual([
      'squat',
      'leg_press',
      'leg_extension',
      'hamstring_curl',
    ]);
    const pull = pick({ focus: 'pull' });
    expect(pull.every((e) => e.focus === 'pull')).toBe(true);
    expect(ids(pull).slice(0, 2)).toEqual(['row_lat', 'row_upper']);
  });

  it('only offers gym or both exercises, never home-only ones', () => {
    for (const focus of ['push', 'legs', 'pull'] as const) {
      expect(pick({ focus, count: 4 }).every((e) => e.location !== 'home')).toBe(true);
    }
    // A core isolation with location "both" can be offered at the gym.
    const pool = pickExercises({
      focus: 'core',
      location: 'gym',
      count: 20,
      catalog: CATALOG,
      lastDone: {},
    });
    expect(ids(pool)).toContain('reverse_crunch');
    expect(pool.some((e) => e.location === 'home')).toBe(false);
  });

  it('rotates toward what was done least recently, and what was never done first', () => {
    const lastDone = { chest_press: '2026-01-05', overhead_press: '2026-01-07' };
    // Dips were never done, so they lead. Then chest press (older), not overhead press.
    expect(ids(pick({ lastDone }))).toEqual([
      'dips',
      'chest_press',
      'triceps_pushdown',
      'overhead_triceps',
    ]);
  });

  it('puts the exercise done longest ago first among those that were done', () => {
    const lastDone = {
      chest_press: '2026-01-20',
      overhead_press: '2026-01-05',
      dips: '2026-01-12',
      triceps_pushdown: '2026-01-19',
      overhead_triceps: '2026-01-02',
      shrug: '2026-01-03',
      lateral_raise: '2026-01-04',
    };
    expect(ids(pick({ lastDone }))).toEqual([
      'overhead_press',
      'dips',
      'overhead_triceps',
      'shrug',
    ]);
  });

  it('picks favorites first', () => {
    const favorites = new Set(['lateral_raise', 'overhead_press']);
    expect(ids(pick({ favorites }))).toEqual([
      'overhead_press',
      'chest_press',
      'lateral_raise',
      'triceps_pushdown',
    ]);
  });

  it('lets a favorite win over recency', () => {
    const favorites = new Set(['chest_press']);
    const lastDone = { chest_press: '2026-02-01' };
    expect(ids(pick({ favorites, lastDone }))[0]).toBe('chest_press');
  });

  it('skips hidden exercises', () => {
    const hidden = new Set(['chest_press', 'dips']);
    expect(ids(pick({ hidden }))).toEqual([
      'overhead_press',
      'triceps_pushdown',
      'overhead_triceps',
      'shrug',
    ]);
  });

  it('proposes fewer than asked for when too little is left, and nothing when all is hidden', () => {
    const push = CATALOG.filter((e) => e.focus === 'push' && e.location !== 'home').map(
      (e) => e.id,
    );
    expect(pick({ hidden: new Set(push.slice(2)) })).toHaveLength(2);
    expect(pick({ hidden: new Set(push) })).toEqual([]);
  });

  it('fills with compounds when there are too few isolation exercises', () => {
    // Keep three compounds and one isolation.
    const keep = new Set(['chest_press', 'overhead_press', 'dips', 'shrug']);
    const hidden = new Set(
      CATALOG.filter((e) => e.focus === 'push' && !keep.has(e.id)).map((e) => e.id),
    );
    expect(ids(pick({ hidden }))).toEqual([
      'chest_press',
      'overhead_press',
      'dips',
      'shrug',
    ]);
  });

  it('never repeats an exercise', () => {
    for (const focus of ['push', 'legs', 'pull'] as const) {
      const list = ids(
        pickExercises({
          focus,
          location: 'gym',
          count: 50,
          catalog: CATALOG,
          lastDone: {},
        }),
      );
      expect(new Set(list).size).toBe(list.length);
    }
  });

  it('gives the same answer for the same input', () => {
    expect(ids(pick())).toEqual(ids(pick()));
  });

  it('keeps the order steady when ranks tie, following the catalog', () => {
    // Nothing done, nothing favorite: the owner order of the catalog decides.
    const order = CATALOG.filter(
      (e) => e.focus === 'push' && e.location !== 'home' && e.kind === 'isolation',
    ).map((e) => e.id);
    expect(ids(pick({ count: 20 })).filter((id) => order.includes(id))).toEqual(order);
  });

  it('includes a custom gym exercise like a seed one', () => {
    const custom: PickExercise = {
      ...byId('chest_press'),
      id: 'custom_incline_press',
      location: 'gym',
    };
    const catalog = [...CATALOG, custom];
    const list = pickExercises({
      focus: 'push',
      location: 'gym',
      count: 4,
      catalog,
      lastDone: {
        chest_press: '2026-01-01',
        overhead_press: '2026-01-02',
        dips: '2026-01-03',
      },
    });
    // The custom exercise was never done, so it leads.
    expect(ids(list)[0]).toBe('custom_incline_press');
    const fav = pickExercises({
      focus: 'push',
      location: 'gym',
      count: 4,
      catalog,
      favorites: new Set(['custom_incline_press']),
      lastDone: {},
    });
    expect(ids(fav)[0]).toBe('custom_incline_press');
  });
});

describe('home sessions (TRAINING_RULES 6.4)', () => {
  const home = (equipmentKeys: string[], over: Partial<PickInput> = {}) =>
    pick({ location: 'home', equipmentKeys, ...over });

  it('maps each gym exercise to its first alternative that fits the equipment', () => {
    const list = home(['dumbbell', 'bench']);
    expect(ids(list)).toEqual([
      'db_bench_press',
      'db_overhead_press',
      'db_overhead_triceps',
      'db_shrug',
    ]);
    // chest_press lists db_bench_press before db_floor_press and rr_pushup, and the first fit wins.
    expect(list.every((e) => e.location !== 'gym')).toBe(true);
  });

  it('works with bodyweight alone, and drops slots with no fit', () => {
    const list = home([]);
    expect(ids(list)).toContain('rr_pushup');
    expect(ids(list)).toContain('pike_pushup');
    // Every pick needs nothing but the body.
    expect(list.every((e) => e.equipment.every((x) => x === 'bodyweight'))).toBe(true);
    expect(list.length).toBeLessThan(4);
    expect(list.length).toBeGreaterThan(0);
  });

  it('uses a later alternative when the first does not fit', () => {
    // Bands only: triceps pushdown falls to the band version.
    const list = home(['bands']);
    expect(ids(list)).toContain('band_pushdown');
  });

  it('never offers an exercise whose equipment is missing', () => {
    for (const keys of [
      [],
      ['bands'],
      ['dumbbell'],
      ['dumbbell', 'bench'],
      ['pullup_bar', 'bands'],
      ['kettlebell'],
    ]) {
      for (const focus of ['push', 'legs', 'pull'] as const) {
        const list = pickExercises({
          focus,
          location: 'home',
          count: 4,
          catalog: CATALOG,
          lastDone: {},
          equipmentKeys: keys,
        });
        const avail = new Set([...keys, 'bodyweight']);
        for (const e of list) {
          expect(
            e.equipment.every((x) => avail.has(x)),
            `${e.id} with ${keys.join('+') || 'no equipment'}`,
          ).toBe(true);
        }
      }
    }
  });

  it('never offers the same exercise twice, even when two gym exercises point to it', () => {
    const list = ids(home(['dumbbell', 'bench'], { count: 20 }));
    expect(new Set(list).size).toBe(list.length);
    // db_overhead_triceps is an alternative of two gym exercises. It is used once.
    expect(list.filter((id) => id === 'db_overhead_triceps')).toHaveLength(1);
  });

  it('picks another slot when one cannot be filled', () => {
    // With bodyweight only the Pallof press slot fails (it needs bands). The rest fills the session.
    const list = home([], { focus: 'core', count: 3 });
    expect(list.length).toBeGreaterThan(0);
    expect(list.every((e) => e.focus === 'core')).toBe(true);
    expect(ids(list)).not.toContain('band_pallof_press');
  });

  it('offers a gym exercise that is also done at home (location "both") as itself', () => {
    const list = home([], { focus: 'core', count: 20 });
    expect(ids(list)).toContain('reverse_crunch');
  });

  it('rotates on the recency of the gym exercise and its alternatives', () => {
    // Chest press was done last week. Its home slot comes after slots never done.
    const lastDone = { chest_press: '2026-02-01' };
    const list = home(['dumbbell', 'bench'], { lastDone });
    expect(ids(list)[0]).not.toBe('db_bench_press');
    // Doing the home version counts the same as doing the gym one.
    const viaHome = home(['dumbbell', 'bench'], {
      lastDone: { db_bench_press: '2026-02-01' },
    });
    expect(ids(viaHome)[0]).not.toBe('db_bench_press');
  });

  it('skips a hidden alternative and uses the next one', () => {
    const list = home(['dumbbell', 'bench'], { hidden: new Set(['db_bench_press']) });
    expect(ids(list)).not.toContain('db_bench_press');
    expect(ids(list)).toContain('db_floor_press');
  });

  it('does not let a hidden gym exercise stop its home version', () => {
    const list = home(['dumbbell', 'bench'], { hidden: new Set(['chest_press']) });
    expect(ids(list)).toContain('db_bench_press');
  });

  it('puts favorites first', () => {
    const list = home(['dumbbell', 'bench'], {
      favorites: new Set(['db_lateral_raise']),
      count: 4,
    });
    expect(ids(list)).toContain('db_lateral_raise');
    const isolation = list.filter((e) => e.kind !== 'compound');
    expect(isolation[0].id).toBe('db_lateral_raise');
  });

  it('includes a custom home exercise that no gym exercise points to', () => {
    const custom: PickExercise = {
      ...byId('db_bench_press'),
      id: 'custom_ring_press',
      equipment: ['rings'],
      location: 'home',
      homeAlternatives: [],
    };
    const catalog = [...CATALOG, custom];
    const withRings = pickExercises({
      focus: 'push',
      location: 'home',
      count: 4,
      catalog,
      lastDone: {},
      equipmentKeys: ['rings'],
    });
    expect(ids(withRings)).toContain('custom_ring_press');
    // Without rings in the profile it is not offered.
    const without = pickExercises({
      focus: 'push',
      location: 'home',
      count: 4,
      catalog,
      lastDone: {},
      equipmentKeys: [],
    });
    expect(ids(without)).not.toContain('custom_ring_press');
    // A favorite custom exercise goes first.
    const fav = pickExercises({
      focus: 'push',
      location: 'home',
      count: 4,
      catalog,
      lastDone: {},
      equipmentKeys: ['rings'],
      favorites: new Set(['custom_ring_press']),
    });
    expect(ids(fav)[0]).toBe('custom_ring_press');
  });

  it('keeps compounds before isolation and about half the picks compound', () => {
    const list = home(['dumbbell', 'bench', 'bands', 'pullup_bar', 'kettlebell']);
    expect(list.length).toBe(4);
    expect(list.filter((e) => e.kind === 'compound').length).toBeGreaterThanOrEqual(2);
    const firstIsolation = list.findIndex((e) => e.kind !== 'compound');
    expect(list.slice(firstIsolation).every((e) => e.kind !== 'compound')).toBe(true);
  });

  it('offers only bodyweight exercises when the profile lists no equipment', () => {
    const catalog = CATALOG.filter(
      (e) => e.focus !== 'legs' || e.equipment.some((x) => x !== 'bodyweight'),
    );
    const list = pickExercises({
      focus: 'legs',
      location: 'home',
      count: 4,
      catalog,
      lastDone: {},
      equipmentKeys: [],
    });
    expect(list.every((e) => e.equipment.every((x) => x === 'bodyweight'))).toBe(true);
  });
});

describe('muscle groups and the core finisher (Phase 13)', () => {
  const FULL = STRENGTH_EXERCISES as unknown as PickExercise[];
  const groupsOf = (list: PickExercise[]) =>
    list.map((e) => groupOfMuscle(e.primaryMuscles[0]));

  it('builds an arms day from biceps and triceps, covering both', () => {
    const list = pickExercises({
      focus: 'push',
      groups: ['biceps', 'triceps'],
      location: 'gym',
      count: 4,
      catalog: FULL,
      lastDone: {},
    });
    expect(list).toHaveLength(4);
    expect(new Set(groupsOf(list))).toEqual(new Set(['biceps', 'triceps']));
  });

  it('mixes groups across subgroups, one each when count matches', () => {
    const list = pickExercises({
      focus: 'push',
      groups: ['chest', 'quads', 'abs'],
      location: 'gym',
      count: 3,
      catalog: FULL,
      lastDone: {},
    });
    expect(groupsOf(list).sort()).toEqual(['abs', 'chest', 'quads']);
  });

  it('keeps the groups at home and respects the equipment', () => {
    const list = pickExercises({
      focus: 'pull',
      groups: ['biceps'],
      location: 'home',
      count: 3,
      catalog: FULL,
      equipmentKeys: ['dumbbell'],
      lastDone: {},
    });
    expect(list.length).toBeGreaterThan(0);
    for (const e of list) {
      expect(groupOfMuscle(e.primaryMuscles[0])).toBe('biceps');
      expect(e.location).not.toBe('gym');
      expect(e.equipment.every((q) => q === 'dumbbell' || q === 'bodyweight')).toBe(true);
    }
  });

  it('without groups, the focus decides as before', () => {
    const a = pickExercises({
      focus: 'legs',
      location: 'gym',
      count: 4,
      catalog: FULL,
      lastDone: {},
    });
    expect(a.every((e) => e.focus === 'legs')).toBe(true);
  });

  it('meets the compound quota when groups are mostly isolation', () => {
    const list = pickExercises({
      focus: 'push',
      groups: ['chest', 'biceps', 'triceps', 'rear_delts'],
      location: 'gym',
      count: 4,
      catalog: FULL,
      lastDone: {},
    });
    expect(new Set(groupsOf(list))).toEqual(
      new Set(['chest', 'biceps', 'triceps', 'rear_delts']),
    );
    expect(list.filter((e) => e.kind === 'compound').length).toBeGreaterThanOrEqual(2);
  });

  it('never leaves the chosen groups at home, even through an alternative', () => {
    for (const g of ['hamstrings', 'glutes', 'traps', 'lower_back'] as const) {
      const list = pickExercises({
        focus: 'legs',
        groups: [g],
        location: 'home',
        count: 20,
        catalog: FULL,
        equipmentKeys: ['dumbbell', 'bands', 'kettlebell', 'bench'],
        lastDone: {},
      });
      for (const e of list) expect(groupOfMuscle(e.primaryMuscles[0]), e.id).toBe(g);
    }
  });

  it('builds the finisher from abs and obliques, with no barbell compound', () => {
    const fin = pickFinisher(
      { location: 'gym', catalog: FULL, lastDone: {} },
      new Set(),
      6,
    );
    for (const e of fin) {
      expect(['abs', 'obliques']).toContain(groupOfMuscle(e.primaryMuscles[0]));
      expect(e.kind === 'compound' && e.equipment.includes('barbell')).toBe(false);
    }
  });

  it('adds a two-move core finisher that skips what the session has', () => {
    const fin = pickFinisher(
      { location: 'gym', catalog: FULL, lastDone: {} },
      new Set(['reverse_crunch']),
    );
    expect(fin).toHaveLength(FINISHER_COUNT);
    expect(fin.every((e) => e.focus === 'core')).toBe(true);
    expect(ids(fin)).not.toContain('reverse_crunch');
  });
});
