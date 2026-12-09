import {
  dayKinds,
  monthGrid,
  shiftMonth,
  streakWeeks,
  totals,
  weekSummaries,
} from './consistency';

describe('dayKinds', () => {
  it('marks lift, stretch and both', () => {
    const k = dayKinds(['2026-02-02', '2026-02-04'], ['2026-02-04', '2026-02-05']);
    expect(k.get('2026-02-02')).toBe('lift');
    expect(k.get('2026-02-04')).toBe('both');
    expect(k.get('2026-02-05')).toBe('stretch');
    expect(k.get('2026-02-06')).toBeUndefined();
  });
});

describe('monthGrid', () => {
  it('covers February 2026 in 5 Monday weeks, the first starting in January', () => {
    const g = monthGrid('2026-02', 'monday');
    expect(g).toHaveLength(5);
    expect(g[0][0]).toEqual({ date: '2026-01-26', inMonth: false });
    expect(g[0][6]).toEqual({ date: '2026-02-01', inMonth: true });
  });
  it('pads with days of the next and previous month', () => {
    const g = monthGrid('2026-01', 'monday');
    expect(g[0][0]).toEqual({ date: '2025-12-29', inMonth: false });
    expect(g.at(-1)?.at(-1)?.date).toBe('2026-02-01');
    expect(g.every((r) => r.length === 7)).toBe(true);
  });
  it('starts on Sunday when asked', () => {
    const g = monthGrid('2026-02', 'sunday');
    expect(g).toHaveLength(4);
    expect(g[0][0].date).toBe('2026-02-01');
  });
  it('handles December', () => {
    const g = monthGrid('2026-12', 'monday');
    expect(g.at(-1)?.some((d) => d.date === '2026-12-31')).toBe(true);
  });
});

describe('shiftMonth', () => {
  it.each([
    ['2026-02', 1, '2026-03'],
    ['2026-01', -1, '2025-12'],
    ['2026-12', 1, '2027-01'],
    ['2026-03', -14, '2025-01'],
  ])('%s by %s is %s', (m, by, want) => expect(shiftMonth(m, by)).toBe(want));
});

describe('weekSummaries and streakWeeks', () => {
  // Weeks start Mon 2026-01-19, 01-26, 02-02. Today is Wed 02-04.
  const base = {
    from: '2026-01-19',
    today: '2026-02-04',
    weekStart: 'monday' as const,
    overrides: [],
    defaults: { lift: 2, stretch: 2 },
  };
  it('counts done against target per week', () => {
    const s = weekSummaries({
      ...base,
      liftDates: ['2026-01-20', '2026-01-22', '2026-01-27'],
      stretchDates: ['2026-01-19', '2026-01-21', '2026-01-26', '2026-01-28'],
    });
    expect(s.map((w) => w.weekStart)).toEqual(['2026-01-19', '2026-01-26', '2026-02-02']);
    expect(s[0]).toMatchObject({
      lift: { done: 2, target: 2 },
      stretch: { done: 2, target: 2 },
      met: true,
    });
    expect(s[1].met).toBe(false);
  });
  it('uses a stored override for that week', () => {
    const s = weekSummaries({
      ...base,
      liftDates: ['2026-01-27'],
      stretchDates: ['2026-01-26', '2026-01-28'],
      overrides: [{ weekStart: '2026-01-26', liftTarget: 1 }],
    });
    expect(s[1]).toMatchObject({ lift: { done: 1, target: 1 }, met: true });
  });
  it('a target of 0 is met with no sessions', () => {
    const s = weekSummaries({
      ...base,
      liftDates: [],
      stretchDates: [],
      defaults: { lift: 0, stretch: 0 },
    });
    expect(s.every((w) => w.met)).toBe(true);
  });
});

describe('streakWeeks', () => {
  const w = (met: boolean) => ({
    weekStart: 'x',
    lift: { done: 0, target: 0 },
    stretch: { done: 0, target: 0 },
    met,
  });
  it.each([
    [[true, true, true], 3],
    [[true, true, false], 2],
    [[false, true, true], 2],
    [[true, false, true], 1],
    [[false, false, false], 0],
    [[], 0],
  ])('%j gives %s', (flags, want) => {
    // The last entry is the current week. When it is not met it adds nothing, and the weeks
    // before it still count.
    expect(streakWeeks(flags.map(w))).toBe(want);
  });
});

describe('totals', () => {
  it('sums sessions and minutes', () => {
    expect(totals([{ seconds: 3000 }, { seconds: 2400 }], [{ seconds: 600 }])).toEqual({
      liftSessions: 2,
      stretchSessions: 1,
      liftMinutes: 90,
      stretchMinutes: 10,
    });
  });
});
