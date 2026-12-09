import { ctx, ex } from '../../test/strengthFixtures';
import { prescribe, withWarmups } from '../../domain/strength/prescription';
import type { ExerciseProgress } from '../../domain/strength/types';
import { BAND_NAMES, describePrescription, failureText } from './format';

const progress = (over: Partial<ExerciseProgress> = {}): ExerciseProgress => ({
  unit: 'lb',
  stallCount: 0,
  ...over,
});
const at = (week: number, over: Parameters<typeof ctx>[0] = {}) => ({
  ...ctx(over),
  week,
});

describe('failureText', () => {
  it('says what to do on each kind of failure week', () => {
    expect(failureText(null)).toBeNull();
    expect(failureText({ mode: 'failure', extra: true })).toBe('Last set to failure');
    expect(failureText({ mode: 'technical', extra: true })).toBe(
      'Last set: max reps with good form, stop with 1 rep left',
    );
    expect(failureText({ mode: 'max_good_form', extra: false })).toBe(
      'Last set: max reps with good form',
    );
  });
});

describe('describePrescription', () => {
  it('asks for a starting load when there is none', () => {
    const p = prescribe(ex('chest_press'), undefined, at(1));
    expect(describePrescription(p)).toEqual({
      line: '5 x 10. Pick a starting load.',
      notes: ['Rest 90 s'],
    });
  });

  it('gives sets, reps and load, in the unit in use', () => {
    const lb = prescribe(ex('chest_press'), progress({ load: 135, phase: 1 }), at(1));
    expect(describePrescription(lb).line).toBe('5 x 10 at 135 lb');
    const kg = prescribe(
      ex('chest_press'),
      progress({ unit: 'kg', load: 62.5, phase: 2 }),
      at(4, { unit: 'kg' }),
    );
    expect(describePrescription(kg).line).toBe('4 x 8 at 62.5 kg');
  });

  it('adds the failure set, the warm-up count and the rest', () => {
    const squat = prescribe(ex('squat'), progress({ load: 225, phase: 3 }), at(6));
    const [withW] = withWarmups([{ exercise: ex('squat'), prescription: squat }], ctx());
    expect(describePrescription(withW)).toEqual({
      line: '5 x 5 at 225 lb',
      notes: [
        'Last set: max reps with good form, stop with 1 rep left',
        '4 warm-up sets first',
        'Rest 180 s',
      ],
    });
  });

  it('says "to failure" for a machine lift on a failure week', () => {
    const p = prescribe(ex('chest_press'), progress({ load: 100, phase: 1 }), at(2));
    expect(describePrescription(p).notes).toContain('Last set to failure');
  });

  it('names the band', () => {
    expect(BAND_NAMES).toEqual(['Light', 'Medium', 'Heavy', 'Extra heavy']);
    const first = prescribe(ex('band_curl'), undefined, at(1));
    expect(describePrescription(first).line).toBe('5 x 10. Pick a band.');
    const heavy = prescribe(ex('band_curl'), progress({ bandLevel: 2, phase: 1 }), at(1));
    expect(describePrescription(heavy).line).toBe('5 x 10 with the heavy band');
  });

  it('describes a bodyweight ladder with its level name, and holds in seconds', () => {
    const level2 = prescribe(
      ex('rr_pushup'),
      progress({ ladderLevel: 2, target: 6 }),
      at(1),
    );
    expect(describePrescription(level2, 'Incline pushups').line).toBe(
      '3 x 6: Incline pushups',
    );
    const hold = prescribe(ex('rr_dip'), progress({ ladderLevel: 1, target: 20 }), at(1));
    expect(describePrescription(hold, 'Parallel bar support hold').line).toBe(
      '3 x 20 s hold: Parallel bar support hold',
    );
    const first = prescribe(ex('rr_pushup'), undefined, at(1));
    expect(describePrescription(first, 'Wall pushups').line).toBe(
      '3 x 5: Wall pushups. Pick your level.',
    );
    expect(describePrescription(first).line).toBe('3 x 5. Pick your level.');
  });

  it('describes bodyweight work with no ladder', () => {
    const p = prescribe(ex('reverse_crunch'), progress({ target: 8 }), at(1));
    expect(describePrescription(p).line).toBe('3 x 8');
    expect(describePrescription(p).notes).toEqual(['Rest 90 s']);
  });
});
