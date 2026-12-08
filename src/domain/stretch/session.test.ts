import { SEED_LOOKUP } from '../../test/stretchFixtures';
import { totalSeconds, type RoutineRow } from './routine';
import { buildSteps, warmupIdsFor } from './session';

const lunge: RoutineRow = {
  id: 'lunge',
  secs: 30,
  rest: 0,
  rounds: 2,
  sides: ['Left', 'Right'],
};
const hinge: RoutineRow = { id: 'hinge', secs: 40, rest: 0, rounds: 2, sides: ['Both'] };

describe('warmupIdsFor', () => {
  it.each([
    [0, ['march', 'step', 'hinge', 'swing', 'open']],
    [1, ['march', 'step', 'hinge', 'swing', 'open']],
    [2, ['march', 'step', 'arms', 'hinge', 'open']],
    [3, ['march', 'step', 'hinge', 'swing', 'open']],
    [4, ['march', 'step', 'arms', 'hinge', 'open']],
    [5, ['march', 'step', 'hinge', 'swing', 'open']],
    [6, ['march', 'step', 'hinge', 'open', 'ankle']],
    ['quick', ['march', 'step', 'hinge', 'swing', 'open']],
  ] as const)('region %s', (region, ids) => {
    expect(warmupIdsFor(region)).toEqual(ids);
  });

  it('only names stretches in the seed library', () => {
    for (const region of [0, 2, 6, 'quick'] as const) {
      for (const id of warmupIdsFor(region)) expect(SEED_LOOKUP[id]).toBeDefined();
    }
  });
});

describe('buildSteps', () => {
  it('puts the warm-up first, one 60 s step per minute', () => {
    const steps = buildSteps({
      rows: [lunge],
      warmupSec: 300,
      region: 0,
      exercises: SEED_LOOKUP,
    });
    const warm = steps.filter((s) => s.kind === 'warmup');
    expect(warm.map((s) => s.exerciseId)).toEqual([
      'march',
      'step',
      'hinge',
      'swing',
      'open',
    ]);
    expect(warm.every((s) => s.secs === 60 && s.round === 1 && s.rounds === 1)).toBe(
      true,
    );
    expect(steps.slice(0, 5).every((s) => s.kind === 'warmup')).toBe(true);
  });

  it('gives one step per round and side', () => {
    const steps = buildSteps({
      rows: [lunge],
      warmupSec: 0,
      region: 0,
      exercises: SEED_LOOKUP,
    });
    expect(steps.map((s) => `${s.round}${s.side}`)).toEqual([
      '1Left',
      '1Right',
      '2Left',
      '2Right',
    ]);
    expect(steps.every((s) => s.kind === 'hold' && s.secs === 30 && s.rounds === 2)).toBe(
      true,
    );
  });

  it('gives one step per round for Both, Alternate and the 30 s sides', () => {
    const rows: RoutineRow[] = [
      hinge,
      { id: 'march', secs: 60, rest: 0, rounds: 2, sides: ['Alternate'] },
      { id: 'swing', secs: 60, rest: 0, rounds: 2, sides: ['30s each leg'] },
    ];
    const steps = buildSteps({ rows, warmupSec: 0, region: 0, exercises: SEED_LOOKUP });
    expect(steps).toHaveLength(6);
    expect(steps.map((s) => s.side)).toEqual([
      'Both',
      'Both',
      'Alternate',
      'Alternate',
      '30s each leg',
      '30s each leg',
    ]);
  });

  it('numbers steps and records the total', () => {
    const steps = buildSteps({
      rows: [lunge, hinge],
      warmupSec: 180,
      region: 0,
      exercises: SEED_LOOKUP,
    });
    expect(steps).toHaveLength(3 + 4 + 2);
    steps.forEach((s, i) => {
      expect(s.index).toBe(i);
      expect(s.total).toBe(9);
    });
  });

  it('adds up to the planned time', () => {
    for (const warmupSec of [0, 60, 180, 300, 600]) {
      const rows = [lunge, hinge];
      const steps = buildSteps({ rows, warmupSec, region: 2, exercises: SEED_LOOKUP });
      expect(steps.reduce((n, s) => n + s.secs, 0)).toBe(totalSeconds(rows, warmupSec));
    }
  });

  it('uses 1 to 5 warm-up steps and never more', () => {
    const count = (warmupSec: number) =>
      buildSteps({ rows: [], warmupSec, region: 0, exercises: SEED_LOOKUP }).length;
    expect([0, 59, 60, 90, 180, 300, 600].map(count)).toEqual([0, 0, 1, 1, 3, 5, 5]);
  });

  it('skips a stretch that is not in the library', () => {
    const rows: RoutineRow[] = [{ ...lunge, id: 'gone' }, hinge];
    const steps = buildSteps({ rows, warmupSec: 0, region: 0, exercises: SEED_LOOKUP });
    expect(steps.map((s) => s.exerciseId)).toEqual(['hinge', 'hinge']);
  });

  it('works for a quick full body session', () => {
    const steps = buildSteps({
      rows: [lunge],
      warmupSec: 300,
      region: 'quick',
      exercises: SEED_LOOKUP,
    });
    expect(steps.filter((s) => s.kind === 'warmup')).toHaveLength(5);
  });
});
