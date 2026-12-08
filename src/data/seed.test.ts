import { db } from './db';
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
    expect(seedStretches()).toHaveLength(45);
    expect(STRETCH_REGIONS).toHaveLength(7);
    expect(BANDS).toHaveLength(4);
    expect(STRENGTH_EXERCISES).toHaveLength(61);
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
    expect(all).toHaveLength(46);
    expect(all.at(-1)?.custom).toBe(true);
    expect(await allStrengthExercises()).toHaveLength(61);
  });
});
