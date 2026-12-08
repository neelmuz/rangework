import { suggestRegion } from './suggest';
import { deadlineFor, remainingSeconds } from './timer';

describe('timer', () => {
  const T0 = 1_000_000;

  it.each([
    [30_000, 30],
    [29_001, 30], // rounds up, as the legacy timer did
    [1_500, 2],
    [1, 1],
    [0, 0],
    [-5_000, 0],
  ])('%i ms left shows %i s', (msLeft, shown) => {
    expect(remainingSeconds(T0 + msLeft, T0)).toBe(shown);
  });

  it('builds a deadline from the seconds left', () => {
    expect(deadlineFor(T0, 30)).toBe(T0 + 30_000);
    expect(deadlineFor(T0, 0)).toBe(T0);
  });

  it('catches up after the tab was in the background', () => {
    const deadline = deadlineFor(T0, 30);
    // No tick for 20 s, then one.
    expect(remainingSeconds(deadline, T0 + 20_000)).toBe(10);
    // No tick for 90 s, then one.
    expect(remainingSeconds(deadline, T0 + 90_000)).toBe(0);
  });

  it('pausing and resuming keeps the seconds that were left', () => {
    const first = deadlineFor(T0, 30);
    const pausedAt = T0 + 12_000;
    const left = remainingSeconds(first, pausedAt);
    expect(left).toBe(18);
    const later = pausedAt + 60_000; // paused for a minute
    expect(remainingSeconds(deadlineFor(later, left), later)).toBe(18);
  });
});

describe('suggestRegion', () => {
  it('starts at region 0, or the first goal region', () => {
    expect(suggestRegion(undefined, [])).toBe(0);
    expect(suggestRegion(undefined, [4, 2])).toBe(2);
  });

  it('moves to the next region and wraps after 6', () => {
    expect(suggestRegion(0, [])).toBe(1);
    expect(suggestRegion(3, [5])).toBe(4);
    expect(suggestRegion(6, [])).toBe(0);
  });
});
