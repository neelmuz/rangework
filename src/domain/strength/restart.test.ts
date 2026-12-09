import { restartProgress, type RestartFields } from './restart';

describe('restartProgress', () => {
  it('keeps the load as the baseline and starts phase 1 over', () => {
    const next = restartProgress({
      load: 135,
      lastWorkingLoad: 125,
      phase: 3,
      stallCount: 1,
      lastIncreaseDate: '2026-11-20',
      ladderLevel: 4,
    });
    expect(next.load).toBe(135);
    expect(next.lastWorkingLoad).toBe(135);
    expect(next.phase).toBe(1);
    expect(next.stallCount).toBe(0);
    expect(next.lastIncreaseDate).toBeUndefined();
    expect(next.ladderLevel).toBe(4);
  });

  it('handles an exercise with no load', () => {
    const next = restartProgress<RestartFields>({ stallCount: 2, phase: 2 });
    expect(next.load).toBeUndefined();
    expect(next.lastWorkingLoad).toBeUndefined();
    expect(next.phase).toBe(1);
  });
});
