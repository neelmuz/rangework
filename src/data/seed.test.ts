import { db } from './db';
import { MUSCLE_GROUPS, groupOf, type MuscleGroupKey } from '../domain/strength/swap';
import { posePair } from '../features/stretch/pose';
import { subgroupOf } from '../domain/strength/muscles';
import {
  BANDS,
  LADDERS,
  STRENGTH_EXERCISES,
  STRETCH_REGIONS,
  allStrengthExercises,
  allStretches,
  seedStretches,
} from './seed';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe('seeds', () => {
  it('parse with the expected counts', () => {
    expect(seedStretches().length).toBeGreaterThanOrEqual(150);
    expect(STRETCH_REGIONS).toHaveLength(7);
    expect(BANDS).toHaveLength(4);
    expect(STRENGTH_EXERCISES).toHaveLength(253);
    expect(Object.keys(LADDERS).sort()).toEqual([
      'dip',
      'hinge',
      'pullup',
      'pushup',
      'row',
      'squat',
    ]);
  });

  it('region pools and defaults point at real stretches', () => {
    const ids = new Set(seedStretches().map((s) => s.id));
    for (const region of STRETCH_REGIONS) {
      for (const id of [...region.defaultIds, ...region.pools.flat()])
        expect(ids.has(id)).toBe(true);
    }
  });

  it('home alternatives point at real strength exercises', () => {
    const ids = new Set(STRENGTH_EXERCISES.map((e) => e.id));
    for (const e of STRENGTH_EXERCISES) {
      for (const alt of e.homeAlternatives) expect(ids.has(alt)).toBe(true);
    }
  });

  it('merge custom items on read', async () => {
    await db.stretchExercises.put({
      id: 'custom_x',
      name: 'X',
      target: 'T',
      kind: 'Hold',
      secs: 30,
      sides: ['Both'],
      cues: ['c'],
      feel: '',
      easy: '',
      avoid: '',
      pose: 'custom',
    });
    const all = await allStretches();
    expect(all).toHaveLength(seedStretches().length + 1);
    expect(all.at(-1)?.custom).toBe(true);
    expect(await allStrengthExercises()).toHaveLength(STRENGTH_EXERCISES.length);
  });
});

describe('lift how-to text', () => {
  it('gives every lift at least two short cues', () => {
    for (const e of STRENGTH_EXERCISES) {
      expect(e.cues.length, e.id).toBeGreaterThanOrEqual(2);
      for (const c of e.cues) {
        expect(c.length, `${e.id}: ${c}`).toBeLessThanOrEqual(130);
        expect(c, e.id).not.toMatch(/[—–]/);
      }
    }
  });
});

describe('stretch library coverage', () => {
  it('has 150 or more stretches, each with muscle groups', () => {
    const all = seedStretches();
    expect(all.length).toBeGreaterThanOrEqual(150);
    for (const s of all) expect(s.muscles.length, s.id).toBeGreaterThan(0);
  });

  it('gives every muscle group at least 3 stretches', () => {
    const all = seedStretches();
    for (const g of MUSCLE_GROUPS) {
      const n = all.filter((s) => (s.muscles as string[]).includes(g.key)).length;
      expect(n, g.key).toBeGreaterThanOrEqual(3);
    }
  });

  it('keeps every region pool id real, with no repeats inside a pool', () => {
    const ids = new Set(seedStretches().map((s) => s.id));
    for (const r of STRETCH_REGIONS) {
      for (const pool of r.pools) {
        expect(new Set(pool).size).toBe(pool.length);
        for (const id of pool) expect(ids.has(id), `${r.title}: ${id}`).toBe(true);
      }
    }
  });

  it('gives every stretch a unique name', () => {
    const names = seedStretches().map((s) => s.name.toLowerCase());
    expect(new Set(names).size).toBe(names.length);
  });

  it('puts every hold stretch in a region pool', () => {
    const pooled = new Set(STRETCH_REGIONS.flatMap((r) => r.pools.flat()));
    for (const s of seedStretches().filter((x) => x.kind === 'Hold')) {
      expect(pooled.has(s.id), s.id).toBe(true);
    }
  });

  it('resolves every pose key', () => {
    for (const s of seedStretches()) expect(() => posePair(s.pose), s.id).not.toThrow();
  });

  it('adds at most 10 poses beyond the original 45', () => {
    expect(new Set(seedStretches().map((s) => s.pose)).size).toBeLessThanOrEqual(55);
  });
});

describe('strength catalog coverage', () => {
  const ids = () => STRENGTH_EXERCISES.map((e) => e.id);
  const keys = MUSCLE_GROUPS.map((g) => g.key);
  const inGroup = (key: MuscleGroupKey) =>
    STRENGTH_EXERCISES.filter((e) => groupOf({ muscles: e.primaryMuscles }) === key);

  it('has unique ids and every main muscle belongs to a swap group', () => {
    expect(new Set(ids()).size).toBe(ids().length);
    const orphans = STRENGTH_EXERCISES.filter(
      (e) => !groupOf({ muscles: e.primaryMuscles }),
    ).map((e) => `${e.id}: ${e.primaryMuscles[0]}`);
    expect(orphans).toEqual([]);
  });

  it('has 250 to 300 exercises, including face pulls and preacher curls', () => {
    expect(STRENGTH_EXERCISES.length).toBeGreaterThanOrEqual(250);
    expect(STRENGTH_EXERCISES.length).toBeLessThanOrEqual(300);
    expect(ids()).toEqual(expect.arrayContaining(['face_pull', 'preacher_curl']));
  });

  it('gives every muscle group enough exercises at the gym and at home', () => {
    const gym = (k: MuscleGroupKey) => inGroup(k).filter((e) => e.location !== 'home');
    const home = (k: MuscleGroupKey) => inGroup(k).filter((e) => e.location !== 'gym');
    for (const k of keys) {
      expect(gym(k).length, `${k} at the gym`).toBeGreaterThanOrEqual(8);
      expect(home(k).length, `${k} at home`).toBeGreaterThanOrEqual(4);
    }
    // Triceps was the group with no swap alternatives.
    expect(gym('triceps').length).toBeGreaterThanOrEqual(6);
  });

  it('uses only known equipment, enums and schemes', () => {
    const equipment = new Set([
      'machine',
      'cable',
      'barbell',
      'dumbbell',
      'bench',
      'pullup_bar',
      'dip_station',
      'bands',
      'kettlebell',
      'rings',
      'bodyweight',
    ]);
    for (const e of STRENGTH_EXERCISES) {
      expect(e.equipment.length, e.id).toBeGreaterThan(0);
      for (const q of e.equipment) expect(equipment.has(q), `${e.id}: ${q}`).toBe(true);
      expect(['load', 'band_level', 'reps', 'ladder']).toContain(e.scheme);
      expect(e.focus, e.id).toBe(subgroupOf(groupOf({ muscles: e.primaryMuscles })!));
      expect(['gym', 'home', 'both']).toContain(e.location);
    }
  });

  it('has unique names', () => {
    const names = STRENGTH_EXERCISES.map((e) => e.name.toLowerCase());
    expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
  });

  it('a home alternative works the same muscle group as its gym exercise', () => {
    const byId = new Map(STRENGTH_EXERCISES.map((e) => [e.id, e]));
    const off: string[] = [];
    for (const e of STRENGTH_EXERCISES) {
      const own = groupOf({ muscles: e.primaryMuscles });
      for (const alt of e.homeAlternatives) {
        const other = groupOf({ muscles: byId.get(alt)!.primaryMuscles });
        if (other !== own) off.push(`${e.id} (${own}) -> ${alt} (${other})`);
      }
    }
    expect(off).toEqual([]);
  });

  it('a gym-only exercise lists a home alternative that can be done at home', () => {
    const byId = new Map(STRENGTH_EXERCISES.map((e) => [e.id, e]));
    for (const e of STRENGTH_EXERCISES.filter((x) => x.location === 'gym')) {
      expect(
        e.homeAlternatives.length,
        `${e.id} has no home alternative`,
      ).toBeGreaterThan(0);
      for (const alt of e.homeAlternatives) {
        expect(byId.get(alt)?.location, `${e.id} -> ${alt}`).not.toBe('gym');
      }
    }
  });

  it('a scheme matches its equipment: bands use band levels, loads need weights', () => {
    for (const e of STRENGTH_EXERCISES) {
      if (e.scheme === 'band_level') expect(e.equipment, e.id).toContain('bands');
      if (e.scheme === 'load')
        expect(
          e.equipment.some((q) =>
            [
              'machine',
              'cable',
              'barbell',
              'dumbbell',
              'kettlebell',
              'dip_station',
            ].includes(q),
          ),
          e.id,
        ).toBe(true);
    }
  });
});
