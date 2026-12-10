import { describe, expect, it } from 'vitest';
import {
  bandSeries,
  convertLength,
  measurementSeries,
  nextCheckInDate,
  type CheckInRecord,
} from './flexibility';

const START = '2026-11-03';
const profileBands = [1, 1, 1, 1, 1, 1, 1];
const fb = (week: number, region: number, rating: 'easy' | 'right' | 'hard') => ({
  week,
  region,
  rating,
  pain: false,
});

describe('bandSeries', () => {
  it('gives one point per week from week 1 to the current week', () => {
    const s = bandSeries({
      region: 0,
      profileBands,
      feedbackRows: [],
      checkIns: [],
      startDate: START,
      today: '2026-12-01',
    });
    expect(s.map((p) => p.date)).toEqual([
      '2026-11-03',
      '2026-11-10',
      '2026-11-17',
      '2026-11-24',
      '2026-12-01',
    ]);
    expect(s.every((p) => p.value === 1)).toBe(true);
  });

  it('follows feedback one week later', () => {
    const s = bandSeries({
      region: 0,
      profileBands,
      feedbackRows: [fb(1, 0, 'easy'), fb(2, 0, 'easy'), fb(1, 3, 'hard')],
      checkIns: [],
      startDate: START,
      today: '2026-11-24',
    });
    expect(s.map((p) => p.value)).toEqual([1, 2, 3, 3]);
  });

  it('resets to the check-in band in the week of the check-in', () => {
    const s = bandSeries({
      region: 0,
      profileBands,
      feedbackRows: [fb(1, 0, 'easy'), fb(3, 0, 'easy'), fb(4, 0, 'easy')],
      checkIns: [{ date: '2026-11-17', bands: [0, 0, 0, 0, 0, 0, 0] }],
      startDate: START,
      today: '2026-12-01',
    });
    // Weeks 1 and 2 use the profile band. Week 3 holds the check-in band of 0. Week 3
    // feedback is dropped. Week 4 feedback raises week 5.
    expect(s.map((p) => p.value)).toEqual([1, 2, 0, 0, 1]);
  });

  it('is empty before the start date', () => {
    expect(
      bandSeries({
        region: 0,
        profileBands,
        feedbackRows: [],
        checkIns: [],
        startDate: START,
        today: '2026-10-01',
      }),
    ).toEqual([]);
  });
});

describe('measurementSeries', () => {
  const checkIns: CheckInRecord[] = [
    { date: '2026-12-01', bands: [], measurements: { unit: 'in', sitReach: 10 } },
    {
      date: '2026-11-01',
      bands: [],
      measurements: { unit: 'cm', sitReach: 20, frontSplit: 30 },
    },
  ];

  it('sorts by date, skips unset values and converts units', () => {
    const s = measurementSeries(checkIns, 'sitReach', 'cm');
    expect(s.map((p) => p.date)).toEqual(['2026-11-01', '2026-12-01']);
    expect(s[0].value).toBe(20);
    expect(s[1].value).toBeCloseTo(25.4);
    expect(measurementSeries(checkIns, 'frontSplit', 'cm')).toHaveLength(1);
    expect(measurementSeries(checkIns, 'sideSplit', 'cm')).toEqual([]);
  });

  it('converts between inches and centimeters', () => {
    expect(convertLength(2.54, 'cm', 'in')).toBeCloseTo(1);
    expect(convertLength(5, 'in', 'in')).toBe(5);
  });
});

describe('nextCheckInDate', () => {
  it('counts weeks from the last check-in, else from the start', () => {
    expect(nextCheckInDate('2026-11-01', '2026-10-01', 4)).toBe('2026-11-29');
    expect(nextCheckInDate(undefined, '2026-10-01', 6)).toBe('2026-11-12');
  });

  it('is undefined when off or with no anchor', () => {
    expect(nextCheckInDate('2026-11-01', undefined, 0)).toBeUndefined();
    expect(nextCheckInDate(undefined, undefined, 4)).toBeUndefined();
  });
});

describe('checkInOn without sorting', () => {
  it('picks the latest on or before the date, and the last listed on a tie', async () => {
    const { checkInOn } = await import('./flexibility');
    const list = [
      { date: '2026-02-10', id: 'c' },
      { date: '2026-01-05', id: 'a' },
      { date: '2026-02-10', id: 'd' },
      { date: '2026-03-01', id: 'e' },
    ];
    expect(checkInOn(list, '2026-02-20')?.id).toBe('d');
    expect(checkInOn(list, '2026-01-06')?.id).toBe('a');
    expect(checkInOn(list, '2026-01-01')).toBeUndefined();
    expect(checkInOn([], '2026-01-01')).toBeUndefined();
  });
});
