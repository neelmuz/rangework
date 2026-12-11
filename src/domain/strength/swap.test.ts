import {
  MUSCLE_GROUPS,
  groupLabel,
  groupOf,
  groupsWithFit,
  inGroup,
  similarTo,
} from './swap';
import seed from '../../../seed/strength-exercises.json';

const item = (id: string, ...muscles: string[]) => ({ id, muscles });

describe('muscle groups', () => {
  it('has the sixteen groups in four subgroups', () => {
    expect(MUSCLE_GROUPS.map((g) => g.label)).toEqual([
      'Chest',
      'Shoulders',
      'Triceps',
      'Traps',
      'Back',
      'Rear delts',
      'Biceps',
      'Forearms',
      'Quads',
      'Hamstrings',
      'Glutes',
      'Inner thighs',
      'Calves',
      'Abs',
      'Obliques',
      'Lower back',
    ]);
  });

  it('every seed exercise main muscle belongs to a group', () => {
    const list = (
      Array.isArray(seed) ? seed : (seed as { exercises: unknown[] }).exercises
    ) as {
      id: string;
      primaryMuscles: string[];
    }[];
    const orphans = list.filter((e) => !groupOf({ muscles: e.primaryMuscles }));
    expect(orphans.map((e) => e.id)).toEqual([]);
  });

  it('groups by the main muscle, not the helpers', () => {
    expect(groupOf(item('a', 'triceps', 'front_delts'))).toBe('triceps');
    expect(groupOf(item('b', 'front_delts', 'triceps'))).toBe('shoulders');
    expect(groupLabel('shoulders')).toBe('Shoulders');
  });
});

describe('similarTo', () => {
  const pool = [
    item('chest2', 'chest'),
    item('tri1', 'triceps'),
    item('tri2', 'triceps'),
    item('tri3', 'triceps'),
    item('tri4', 'triceps'),
    item('sh1', 'side_delts'),
  ];

  it('gives at most three of the same muscle, in the order of the pool', () => {
    const r = similarTo(item('cur', 'triceps'), pool);
    expect(r.map((x) => x.id)).toEqual(['tri1', 'tri2', 'tri3']);
  });

  it('never returns the exercise being replaced', () => {
    expect(similarTo(item('tri1', 'triceps'), pool).map((x) => x.id)).toEqual([
      'tri2',
      'tri3',
      'tri4',
    ]);
  });

  it('puts the same exact muscle before others in the group', () => {
    const p = [item('f', 'front_delts'), item('s', 'side_delts')];
    expect(similarTo(item('cur', 'side_delts'), p).map((x) => x.id)).toEqual(['s', 'f']);
  });

  it('returns nothing when no exercise shares the muscle group', () => {
    expect(similarTo(item('cur', 'abs'), pool)).toEqual([]);
  });
});

describe('groupsWithFit and inGroup', () => {
  const pool = [item('a', 'chest'), item('b', 'triceps'), item('c', 'side_delts')];
  it('lists only groups with an exercise, in the fixed order', () => {
    expect(groupsWithFit(pool).map((g) => g.label)).toEqual([
      'Chest',
      'Shoulders',
      'Triceps',
    ]);
  });
  it('lists the exercises of one group', () => {
    expect(inGroup(pool, 'shoulders').map((x) => x.id)).toEqual(['c']);
  });
});
