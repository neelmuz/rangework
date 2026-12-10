import type { SetLog } from '../strength/e1rm';
import { exercisesWithHistory, muscleWeek, prTimeline, sessionSeries } from './strength';

const set = (over: Partial<SetLog> & { date: string }): SetLog => ({
  exerciseId: 'bench',
  kind: 'working',
  reps: 5,
  loadKg: 100,
  done: true,
  ...over,
});

describe('exercisesWithHistory', () => {
  it('lists exercises with a counted set and skips warm-ups and undone sets', () => {
    const h = [
      set({ date: '2026-02-02' }),
      set({ date: '2026-02-02', exerciseId: 'squat', kind: 'warmup' }),
      set({ date: '2026-02-02', exerciseId: 'row', done: false }),
    ];
    expect(exercisesWithHistory(h)).toEqual(['bench']);
  });
});

describe('sessionSeries', () => {
  it('gives best e1RM, best load and volume per day, in date order', () => {
    const h = [
      set({ date: '2026-02-09', loadKg: 105, reps: 5 }),
      set({ date: '2026-02-02', loadKg: 100, reps: 5 }),
      set({ date: '2026-02-02', loadKg: 100, reps: 10 }),
      set({ date: '2026-02-02', kind: 'warmup', loadKg: 60, reps: 8 }),
      set({ date: '2026-02-02', exerciseId: 'squat', loadKg: 200 }),
    ];
    const s = sessionSeries(h, 'bench');
    expect(s.map((p) => p.date)).toEqual(['2026-02-02', '2026-02-09']);
    expect(s[0].bestLoad).toBe(100);
    expect(s[0].volume).toBe(1500);
    expect(s[0].e1rm).toBeCloseTo(133.33, 2);
    expect(s[1].e1rm).toBeCloseTo(105 * (1 + 5 / 30), 6);
  });
  it('leaves e1RM out above 10 reps and for bodyweight sets', () => {
    const h = [
      set({ date: '2026-02-02', reps: 12 }),
      set({ date: '2026-02-09', loadKg: 0, reps: 8, exerciseId: 'bench' }),
    ];
    const s = sessionSeries(h, 'bench');
    expect(s[0].e1rm).toBeUndefined();
    expect(s[0].bestLoad).toBe(100);
    expect(s[1]).toEqual({
      date: '2026-02-09',
      e1rm: undefined,
      bestLoad: undefined,
      volume: undefined,
    });
  });
  it('is empty for an exercise with no sets', () => {
    expect(sessionSeries([], 'bench')).toEqual([]);
  });
});

describe('prTimeline', () => {
  it('flags nothing on the first day, then each new record with its date', () => {
    const h = [
      set({ date: '2026-02-02', loadKg: 100, reps: 5 }),
      set({ date: '2026-02-09', loadKg: 105, reps: 5 }),
      set({ date: '2026-02-16', loadKg: 105, reps: 5 }),
    ];
    const prs = prTimeline(h, 'bench');
    expect(prs.every((p) => p.date === '2026-02-09')).toBe(true);
    expect(prs.map((p) => p.type).sort()).toEqual(['e1rm', 'heaviest']);
  });
  it('ignores other exercises', () => {
    const h = [
      set({ date: '2026-02-02', exerciseId: 'squat' }),
      set({ date: '2026-02-09', exerciseId: 'squat', loadKg: 200 }),
    ];
    expect(prTimeline(h, 'bench')).toEqual([]);
  });
});

describe('muscleWeek', () => {
  const ex = {
    bench: { primaryMuscles: ['chest', 'triceps'] },
    row: { primaryMuscles: ['back'] },
  };
  const h = [
    set({ date: '2026-02-02' }),
    set({ date: '2026-02-03' }),
    set({ date: '2026-02-03', exerciseId: 'row' }),
    set({ date: '2026-02-03', kind: 'warmup' }),
    set({ date: '2026-02-09' }),
  ];
  it('counts working sets in the calendar week of the anchor, one per primary muscle', () => {
    expect(muscleWeek(h, ex, 'monday', '2026-02-05')).toEqual({
      chest: 2,
      triceps: 2,
      back: 1,
    });
    expect(muscleWeek(h, ex, 'monday', '2026-02-10')).toEqual({ chest: 1, triceps: 1 });
  });
  it('respects a Sunday week start', () => {
    // Sunday 02-01 to Saturday 02-07 holds 02-02 and 02-03. Monday 02-09 is the next week.
    expect(muscleWeek(h, ex, 'sunday', '2026-02-05').chest).toBe(2);
  });
});

describe('prTimeline matches a day-by-day replay', () => {
  it('gives the same records as comparing each day with every earlier set', async () => {
    const { detectPRs } = await import('../strength/e1rm');
    // A fixed pseudo-random history over 60 days, with unsorted input.
    let seed = 7;
    const next = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const history: SetLog[] = [];
    for (let d = 0; d < 60; d++) {
      const date = `2026-${String(1 + Math.floor(d / 28)).padStart(2, '0')}-${String((d % 28) + 1).padStart(2, '0')}`;
      for (let i = 0; i < 3; i++) {
        history.push(
          set({
            date,
            exerciseId: next() < 0.8 ? 'bench' : 'other',
            reps: 5 + Math.floor(next() * 6),
            loadKg: 40 + Math.floor(next() * 12) * 2.5,
          }),
        );
      }
    }
    history.reverse();
    const own = history.filter((s) => s.exerciseId === 'bench');
    const expected = [...new Set(own.map((s) => s.date))].sort().flatMap((date) =>
      detectPRs(
        own.filter((s) => s.date < date),
        own.filter((s) => s.date === date),
      ),
    );
    expect(prTimeline(history, 'bench')).toEqual(expected);
    expect(expected.length).toBeGreaterThan(0);
  });
});
