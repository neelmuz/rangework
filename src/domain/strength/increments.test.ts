import { ctx, ex } from '../../test/strengthFixtures';
import { exerciseIncrement, lightestLoad } from './increments';

describe('exerciseIncrement (TRAINING_RULES 2)', () => {
  it.each([
    ['squat', 'lb', 10], // lower compound
    ['leg_press', 'lb', 10],
    ['deadlift', 'lb', 10],
    ['chest_press', 'lb', 5], // upper compound
    ['lat_pulldown', 'lb', 5],
    ['biceps_curl', 'lb', 5], // isolation
    ['squat', 'kg', 5],
    ['chest_press', 'kg', 2.5],
    ['biceps_curl', 'kg', 2.5],
  ] as const)('%s in %s jumps %f', (id, unit, jump) => {
    expect(exerciseIncrement(ex(id), ctx({ unit }))).toBe(jump);
  });

  it('uses the edited increment for the unit in use', () => {
    const c = ctx({
      increments: {
        lb: { lower_compound: 15, upper_compound: 2.5, isolation: 2.5 },
        kg: { lower_compound: 5, upper_compound: 2.5, isolation: 1.25 },
      },
    });
    expect(exerciseIncrement(ex('squat'), c)).toBe(15);
    expect(exerciseIncrement(ex('chest_press'), c)).toBe(2.5);
    expect(exerciseIncrement(ex('biceps_curl'), { ...c, unit: 'kg' })).toBe(1.25);
  });

  it('uses the smallest dumbbell jump for dumbbell-only exercises', () => {
    const c = ctx({ equipment: { unit: 'lb', dumbbellStep: 5 } });
    // A lower-compound dumbbell lift would be 10 lb by class. The dumbbells jump by 5.
    expect(exerciseIncrement(ex('goblet_squat'), c)).toBe(5);
    expect(exerciseIncrement(ex('db_bench_press'), c)).toBe(5);
    expect(
      exerciseIncrement(
        ex('db_row'),
        ctx({ equipment: { unit: 'lb', dumbbellStep: 2.5 } }),
      ),
    ).toBe(2.5);
  });

  it('converts a dumbbell jump from another unit and rounds to 0.5', () => {
    // 2 kg is 4.41 lb, which rounds to 4.5.
    expect(
      exerciseIncrement(
        ex('db_row'),
        ctx({ unit: 'lb', equipment: { unit: 'kg', dumbbellStep: 2 } }),
      ),
    ).toBe(4.5);
    // 5 lb is 2.27 kg, which rounds to 2.5.
    expect(
      exerciseIncrement(
        ex('db_row'),
        ctx({ unit: 'kg', equipment: { unit: 'lb', dumbbellStep: 5 } }),
      ),
    ).toBe(2.5);
  });

  it('does not apply the dumbbell jump to machines, barbells, kettlebells or mixed exercises', () => {
    const c = ctx({ equipment: { unit: 'lb', dumbbellStep: 2.5 } });
    expect(exerciseIncrement(ex('chest_press'), c)).toBe(5); // machine
    expect(exerciseIncrement(ex('squat'), c)).toBe(10); // barbell
    expect(exerciseIncrement(ex('kb_deadlift'), c)).toBe(10); // kettlebell
    // A gym curl lists dumbbell, cable and barbell. The home dumbbell jump is not its jump.
    expect(exerciseIncrement(ex('biceps_curl'), c)).toBe(5);
  });

  it('falls back to the class when no dumbbell jump is set', () => {
    expect(exerciseIncrement(ex('db_row'), ctx())).toBe(5);
    expect(exerciseIncrement(ex('db_row'), ctx({ equipment: { unit: 'lb' } }))).toBe(5);
  });

  it('treats an unknown class as isolation', () => {
    expect(
      exerciseIncrement({ incrementClass: 'odd', equipment: ['cable'] }, ctx()),
    ).toBe(5);
  });
});

describe('lightestLoad', () => {
  it('is the empty bar for barbell exercises', () => {
    expect(lightestLoad(ex('squat'), ctx({ unit: 'lb' }))).toBe(45);
    expect(lightestLoad(ex('squat'), ctx({ unit: 'kg' }))).toBe(20);
  });

  it('is one increment for everything else', () => {
    expect(lightestLoad(ex('chest_press'), ctx())).toBe(5);
    expect(lightestLoad(ex('leg_press'), ctx())).toBe(10);
    expect(
      lightestLoad(ex('db_row'), ctx({ equipment: { unit: 'lb', dumbbellStep: 2.5 } })),
    ).toBe(2.5);
  });
});
