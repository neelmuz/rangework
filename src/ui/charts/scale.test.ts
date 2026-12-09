import { dateScale, niceTicks, shortDate, trimNumber } from './scale';

describe('niceTicks', () => {
  it.each([
    [0, 10, 3, [0, 5, 10]],
    [92, 118, 3, [80, 100, 120]],
    [0, 1, 3, [0, 0.5, 1]],
    [0, 0, 3, [-1, 0, 1]],
  ])('%s to %s', (min, max, n, want) => {
    const t = niceTicks(min, max, n);
    expect(t).toEqual(want);
    expect(t[0]).toBeLessThanOrEqual(min);
    expect(t[t.length - 1]).toBeGreaterThanOrEqual(max);
  });
  it('falls back for non-finite input', () => {
    expect(niceTicks(NaN, 5)).toEqual([0, 1]);
  });
});

describe('dateScale', () => {
  it('maps first to 0 and last to 1', () => {
    const f = dateScale(['2026-02-01', '2026-02-11']);
    expect(f('2026-02-01')).toBe(0);
    expect(f('2026-02-06')).toBe(0.5);
    expect(f('2026-02-11')).toBe(1);
  });
  it('centers a single date', () => {
    expect(dateScale(['2026-02-01'])('2026-02-01')).toBe(0.5);
  });
});

describe('formatting', () => {
  it('formats dates and numbers', () => {
    expect(shortDate('2026-02-09')).toBe('Feb 9');
    expect(trimNumber(105)).toBe('105');
    expect(trimNumber(116.6667)).toBe('116.7');
  });
});
