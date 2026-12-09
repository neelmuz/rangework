import {
  adjust,
  feedbackByWeek,
  levelFor,
  levelFrom,
  type FeedbackByWeek,
} from './bands';

describe('adjust', () => {
  it.each([
    // level, rating, pain, expected
    [1, 'easy', false, 2],
    [1, 'right', false, 1],
    [1, 'hard', false, 0],
    [1, 'easy', true, 0], // pain wins over "easy"
    [1, 'right', true, 0],
    [1, 'hard', true, 0],
    [0, 'hard', false, 0], // clamps at the bottom
    [0, 'right', true, 0],
    [3, 'easy', false, 3], // clamps at the top
    [3, 'hard', false, 2],
    [2, 'easy', false, 3],
  ] as const)('level %i, %s, pain %s gives %i', (level, rating, pain, expected) => {
    expect(adjust(level, rating, pain)).toBe(expected);
  });
});

describe('levelFor', () => {
  const none: FeedbackByWeek = {};

  it('is the baseline with no feedback, in any week', () => {
    for (const week of [1, 2, 10, 500]) expect(levelFor(2, none, week)).toBe(2);
  });

  it('ignores feedback for the current week', () => {
    const fb: FeedbackByWeek = { 1: { rating: 'hard', pain: false } };
    expect(levelFor(2, fb, 1)).toBe(2);
  });

  it.each([
    ['easy', false, 2],
    ['right', false, 1],
    ['hard', false, 0],
    ['easy', true, 0],
    ['right', true, 0],
  ] as const)(
    'week 1 %s with pain %s sets week 2 to band %i from baseline 1',
    (rating, pain, expected) => {
      expect(levelFor(1, { 1: { rating, pain } }, 2)).toBe(expected);
    },
  );

  it('chains several weeks and clamps at both ends', () => {
    const fb: FeedbackByWeek = {
      1: { rating: 'easy', pain: false }, // 1 to 2
      2: { rating: 'easy', pain: false }, // 2 to 3
      3: { rating: 'easy', pain: false }, // stays 3
      4: { rating: 'hard', pain: false }, // 3 to 2
    };
    expect(levelFor(1, fb, 2)).toBe(2);
    expect(levelFor(1, fb, 3)).toBe(3);
    expect(levelFor(1, fb, 4)).toBe(3);
    expect(levelFor(1, fb, 5)).toBe(2);
    expect(levelFor(1, fb, 6)).toBe(2);
  });

  it('skips weeks with no feedback', () => {
    const fb: FeedbackByWeek = {
      1: { rating: 'hard', pain: false },
      4: { rating: 'hard', pain: false },
    };
    expect(levelFor(3, fb, 3)).toBe(2);
    expect(levelFor(3, fb, 5)).toBe(1);
  });

  it('keeps the baseline inside 0 to 3', () => {
    expect(levelFor(9, none, 1)).toBe(3);
    expect(levelFor(-2, none, 1)).toBe(0);
  });
});

describe('feedbackByWeek', () => {
  const rows = [
    { week: 1, region: 2, rating: 'hard', pain: false },
    { week: 1, region: 3, rating: 'easy', pain: false },
    { week: 2, region: 2, rating: 'easy', pain: true },
  ] as const;

  it('keeps only the region asked for', () => {
    expect(feedbackByWeek(rows, 2)).toEqual({
      1: { rating: 'hard', pain: false },
      2: { rating: 'easy', pain: true },
    });
    expect(feedbackByWeek(rows, 5)).toEqual({});
  });
});

describe('levelFrom', () => {
  const fb: FeedbackByWeek = {
    1: { rating: 'easy', pain: false },
    2: { rating: 'easy', pain: false },
    3: { rating: 'hard', pain: false },
    4: { rating: 'easy', pain: false },
  };

  it('matches levelFor when it starts at week 1', () => {
    for (const week of [1, 2, 3, 4, 5, 9]) {
      expect(levelFrom(1, fb, 1, week)).toBe(levelFor(1, fb, week));
    }
  });

  it('holds the baseline until the first week after the reset', () => {
    for (const week of [1, 2, 3]) expect(levelFrom(2, fb, 3, week)).toBe(2);
  });

  it('adjusts from the new baseline using only later feedback', () => {
    expect(levelFrom(2, fb, 3, 4)).toBe(1);
    expect(levelFrom(2, fb, 3, 5)).toBe(2);
  });

  it('ignores feedback from before the reset', () => {
    expect(levelFrom(0, fb, 5, 9)).toBe(0);
  });
});
