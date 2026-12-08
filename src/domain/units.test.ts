import {
  DEFAULT_INCREMENTS,
  KG_PER_LB,
  canonicalKg,
  convertWeight,
  formatWeight,
  fromKg,
  incrementFor,
  roundToIncrement,
  toKg,
} from './units';

describe('conversion', () => {
  it.each([
    [0, 'lb', 0],
    [1, 'lb', 0.45359237],
    [45, 'lb', 20.4116],
    [135, 'lb', 61.2349],
    [225, 'lb', 102.0582],
    [100, 'kg', 100],
  ] as const)('toKg(%f %s) is about %f', (load, unit, kg) => {
    expect(toKg(load, unit)).toBeCloseTo(kg, 3);
  });

  it('uses the exact pound definition', () => {
    expect(KG_PER_LB).toBe(0.45359237);
  });

  it.each([0, 2.5, 5, 45, 62.5, 135, 315.5])('round trips %f lb through kg', (lb) => {
    expect(fromKg(toKg(lb, 'lb'), 'lb')).toBeCloseTo(lb, 9);
  });

  it('converts between units and leaves the same unit alone', () => {
    expect(convertWeight(100, 'kg', 'lb')).toBeCloseTo(220.462, 3);
    expect(convertWeight(220.462, 'lb', 'kg')).toBeCloseTo(100, 3);
    expect(convertWeight(37.5, 'lb', 'lb')).toBe(37.5);
  });

  it('rejects values that are not numbers', () => {
    expect(() => toKg(Number.NaN, 'kg')).toThrow(RangeError);
    expect(() => fromKg(Infinity, 'lb')).toThrow(RangeError);
  });
});

describe('canonicalKg', () => {
  it.each([
    [100, 'lb', 45.36],
    [135, 'lb', 61.23],
    [50, 'kg', 50],
    [2.5, 'kg', 2.5],
    [5, 'lb', 2.27],
  ] as const)('%f %s is %f kg', (load, unit, kg) => {
    expect(canonicalKg(load, unit)).toBe(kg);
  });

  it('stays within the stored-row tolerance of 0.05 kg', () => {
    for (let lb = 0; lb <= 500; lb += 2.5) {
      expect(Math.abs(canonicalKg(lb, 'lb') - toKg(lb, 'lb'))).toBeLessThanOrEqual(0.005);
    }
  });
});

describe('roundToIncrement', () => {
  it.each([
    // value, increment, mode, expected
    [132, 5, 'nearest', 130],
    [133, 5, 'nearest', 135],
    [132.5, 5, 'nearest', 135], // a tie goes up
    [127.5, 5, 'nearest', 130],
    [132, 5, 'up', 135],
    [135, 5, 'up', 135],
    [135.01, 5, 'up', 140],
    [132, 5, 'down', 130],
    [135, 5, 'down', 135],
    [134.99, 5, 'down', 130],
    [22.5, 2.5, 'nearest', 22.5],
    [23.7, 2.5, 'nearest', 22.5],
    [23.75, 2.5, 'nearest', 25], // a tie goes up
    [23.7, 2.5, 'down', 22.5],
    [61.23, 2.5, 'nearest', 60],
    [61.25, 2.5, 'nearest', 62.5], // a tie goes up
    [0, 5, 'nearest', 0],
    [0, 5, 'up', 0],
    [2, 10, 'nearest', 0],
    [5, 10, 'nearest', 10],
  ] as const)('roundToIncrement(%f, %f, %s) is %f', (value, inc, mode, expected) => {
    expect(roundToIncrement(value, inc, mode)).toBe(expected);
  });

  it('is not thrown off by float noise', () => {
    expect(roundToIncrement(0.3, 0.1, 'nearest')).toBe(0.3);
    expect(roundToIncrement(0.3, 0.1, 'up')).toBe(0.3);
    expect(roundToIncrement(0.3, 0.1, 'down')).toBe(0.3);
    expect(roundToIncrement(0.1 + 0.2, 0.1, 'up')).toBe(0.3);
    expect(roundToIncrement(1.1 * 100, 5, 'up')).toBe(110);
  });

  it('applies the Phase 1 to 2 jump: last load x 1.10, rounded up', () => {
    expect(roundToIncrement(100 * 1.1, 5, 'up')).toBe(110);
    expect(roundToIncrement(135 * 1.1, 5, 'up')).toBe(150);
    expect(roundToIncrement(60 * 1.1, 2.5, 'up')).toBe(67.5);
  });

  it('rounds a 10 percent drop to the increment', () => {
    expect(roundToIncrement(135 * 0.9, 5, 'nearest')).toBe(120);
    expect(roundToIncrement(100 * 0.9, 2.5, 'nearest')).toBe(90);
  });

  it('rejects bad input', () => {
    expect(() => roundToIncrement(10, 0)).toThrow('greater than 0');
    expect(() => roundToIncrement(10, -5)).toThrow('greater than 0');
    expect(() => roundToIncrement(10, Number.NaN)).toThrow(RangeError);
    expect(() => roundToIncrement(-1, 5)).toThrow('negative');
    expect(() => roundToIncrement(Infinity, 5)).toThrow(RangeError);
  });
});

describe('formatWeight', () => {
  it.each([
    [135, 'lb', '135 lb'],
    [62.5, 'kg', '62.5 kg'],
    [61.2349, 'kg', '61.23 kg'],
    [100.0, 'kg', '100 kg'],
    [0, 'lb', '0 lb'],
  ] as const)('formats %f %s as "%s"', (value, unit, text) => {
    expect(formatWeight(value, unit)).toBe(text);
  });
});

describe('increments', () => {
  it('has the TRAINING_RULES 2 defaults per unit', () => {
    expect(DEFAULT_INCREMENTS.lb).toEqual({
      lower_compound: 10,
      upper_compound: 5,
      isolation: 5,
    });
    expect(DEFAULT_INCREMENTS.kg).toEqual({
      lower_compound: 5,
      upper_compound: 2.5,
      isolation: 2.5,
    });
  });

  it('reads the increment for a class and unit', () => {
    expect(incrementFor('lower_compound', DEFAULT_INCREMENTS, 'lb')).toBe(10);
    expect(incrementFor('isolation', DEFAULT_INCREMENTS, 'kg')).toBe(2.5);
    const custom = {
      ...DEFAULT_INCREMENTS,
      lb: { ...DEFAULT_INCREMENTS.lb, isolation: 2.5 },
    };
    expect(incrementFor('isolation', custom, 'lb')).toBe(2.5);
  });
});
