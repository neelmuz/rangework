import { addDays } from '../dates';
import { ctx, ex } from '../../test/strengthFixtures';
import { prescribe } from './prescription';
import { programWeek } from './program';
import { progressExercise } from './progression';
import type { Effort, ExerciseProgress } from './types';

// A whole program for one lift, run through the real rules. Week 1 starts on Monday
// 2026-01-05. Each row is one session: the week, the phase, the sets and reps asked for, the
// load asked for, and whether the week carried the failure set.

const FIRST_MONDAY = '2026-01-05';
const START_LOAD = 100;

interface Row {
  week: number;
  date: string;
  phase: number;
  sets: number;
  reps: number;
  load: number;
  failure: boolean;
}

interface Options {
  exerciseId?: string;
  /** Days after the Monday of each training week. */
  days: number[];
  weeks?: number;
  /** Weeks with no training at all. */
  skipWeeks?: number[];
  effort?: (week: number, indexInWeek: number) => Effort;
  /** Reps reached on each regular set, given the prescription. Default: exactly the target. */
  reps?: (target: number, week: number, indexInWeek: number) => number;
  /** Reps reached on the extra failure set. */
  failureReps?: number;
  weekStart?: 'monday' | 'sunday';
}

function simulate(opts: Options): { rows: Row[]; final: ExerciseProgress | undefined } {
  const exercise = ex(opts.exerciseId ?? 'chest_press');
  const weeks = opts.weeks ?? 10;
  const rows: Row[] = [];
  const dates: string[] = [];
  for (let w = 0; w < weeks; w++) {
    if (opts.skipWeeks?.includes(w + 1)) continue;
    for (const d of opts.days) dates.push(addDays(FIRST_MONDAY, w * 7 + d));
  }
  const first = dates[0];
  const weekStart = opts.weekStart ?? 'monday';

  let progress: ExerciseProgress | undefined;
  const perWeek = new Map<number, number>();
  for (const date of dates) {
    const week = programWeek(first, date, weekStart);
    const index = perWeek.get(week) ?? 0;
    perWeek.set(week, index + 1);
    const c = { ...ctx({ weekStart }), week };

    const p = prescribe(exercise, progress, c);
    const load = p.load ?? START_LOAD;
    const reps = opts.reps?.(p.reps, week, index) ?? p.reps;
    const sets: { reps: number; kind: 'working' | 'failure'; done: boolean }[] =
      Array.from({ length: p.sets }, () => ({ reps, kind: 'working', done: true }));
    if (p.failureSet?.extra) {
      sets.push({ reps: opts.failureReps ?? p.reps + 3, kind: 'failure', done: true });
    }
    rows.push({
      week,
      date,
      phase: p.phase,
      sets: p.sets,
      reps: p.reps,
      load,
      failure: p.failureSet !== null,
    });
    progress = progressExercise(
      exercise,
      progress,
      {
        date,
        load,
        targetReps: p.reps,
        targetSets: p.targetSets,
        sets,
        effort: opts.effort?.(week, index) ?? 'solid',
      },
      c,
    );
  }
  return { rows, final: progress };
}

const MWF = [0, 2, 4];
const MON_THU = [0, 3];

describe('10 weeks, 3 sessions a week (Mon, Wed, Fri), every session Solid with all reps hit', () => {
  const { rows } = simulate({ days: MWF });

  it('has 30 sessions, 3 in each week', () => {
    expect(rows).toHaveLength(30);
    for (let w = 1; w <= 10; w++)
      expect(rows.filter((r) => r.week === w)).toHaveLength(3);
  });

  it('moves from phase 1 to 2 to 3 at weeks 3 and 6', () => {
    const phaseByWeek = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(
      (w) => rows.find((r) => r.week === w)!.phase,
    );
    expect(phaseByWeek).toEqual([1, 1, 2, 2, 2, 3, 3, 3, 3, 3]);
  });

  it('asks for 5 x 10, then 4 x 8, then 5 x 5', () => {
    const shapes = (phase: number) => [
      ...new Set(rows.filter((r) => r.phase === phase).map((r) => `${r.sets}x${r.reps}`)),
    ];
    expect(shapes(1)).toEqual(['5x10']);
    expect(shapes(2)).toEqual(['4x8']);
    expect(shapes(3)).toEqual(['5x5']);
  });

  it('adds the failure set in weeks 2, 4, 6, 8 and 10', () => {
    const failureWeeks = [...new Set(rows.filter((r) => r.failure).map((r) => r.week))];
    expect(failureWeeks).toEqual([2, 4, 6, 8, 10]);
  });

  it('phase 1 adds one increment a session: 100 to 125', () => {
    expect(rows.slice(0, 6).map((r) => r.load)).toEqual([100, 105, 110, 115, 120, 125]);
  });

  it('phase 2 starts at last lifted x 1.10 rounded up (125 gives 140), then adds one increment a session', () => {
    expect(rows.slice(6, 15).map((r) => r.load)).toEqual([
      140, 145, 150, 155, 160, 165, 170, 175, 180,
    ]);
  });

  it('phase 3 starts at 200 (180 x 1.10 = 198, rounded up) and rises once a week', () => {
    expect(rows.slice(15).map((r) => r.load)).toEqual([
      200,
      205,
      205, // week 6: one increase, after the first session
      205,
      210,
      210, // week 7
      210,
      215,
      215, // week 8
      215,
      220,
      220, // week 9
      220,
      225,
      225, // week 10
    ]);
  });

  it('the load never falls in a program where every session is hit', () => {
    const loads = rows.map((r) => r.load);
    for (let i = 1; i < loads.length; i++)
      expect(loads[i]).toBeGreaterThanOrEqual(loads[i - 1]);
  });
});

describe('10 weeks, 2 sessions a week (Mon, Thu), every session Solid with all reps hit', () => {
  const { rows } = simulate({ days: MON_THU });

  it('has 20 sessions, 2 in each week', () => {
    expect(rows).toHaveLength(20);
    for (let w = 1; w <= 10; w++)
      expect(rows.filter((r) => r.week === w)).toHaveLength(2);
  });

  it('phase 1: 100, 105, 110, 115', () => {
    expect(rows.filter((r) => r.phase === 1).map((r) => r.load)).toEqual([
      100, 105, 110, 115,
    ]);
  });

  it('phase 2 starts at 130 (115 x 1.10 = 126.5, rounded up) and adds one increment a session', () => {
    expect(rows.filter((r) => r.phase === 2).map((r) => r.load)).toEqual([
      130, 135, 140, 145, 150, 155,
    ]);
  });

  it('phase 3 starts at 175 (155 x 1.10 = 170.5, rounded up) and rises once a week', () => {
    expect(rows.filter((r) => r.phase === 3).map((r) => r.load)).toEqual([
      175,
      180, // week 6
      180,
      185, // week 7
      185,
      190, // week 8
      190,
      195, // week 9
      195,
      200, // week 10
    ]);
  });

  it('has the same phases, sets, reps and failure weeks as 3 a week', () => {
    const three = simulate({ days: MWF }).rows;
    const shape = (rs: Row[]) =>
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((w) => {
        const r = rs.find((x) => x.week === w)!;
        return `${r.phase}:${r.sets}x${r.reps}:${r.failure}`;
      });
    expect(shape(rows)).toEqual(shape(three));
  });

  it('gets fewer chances to progress, so it ends lighter', () => {
    const three = simulate({ days: MWF }).rows;
    expect(rows.at(-1)!.load).toBeLessThan(three.at(-1)!.load);
  });
});

describe('a lower-body lift on the 10 lb grid', () => {
  it('jumps in tens: 3 a week', () => {
    const { rows } = simulate({ exerciseId: 'squat', days: MWF });
    expect(rows.slice(0, 6).map((r) => r.load)).toEqual([100, 110, 120, 130, 140, 150]);
    // Last lifted 150 x 1.10 = 165, rounded up on a 10 lb grid to 170.
    expect(rows[6].load).toBe(170);
    expect(rows.every((r) => r.load % 10 === 0)).toBe(true);
  });
});

describe('a kilogram lifter', () => {
  it('uses 2.5 kg jumps and rounds the phase jump up to 2.5', () => {
    const exercise = ex('chest_press');
    const kg = ctx({ unit: 'kg' });
    let progress: ExerciseProgress | undefined;
    const loads: number[] = [];
    // Phase 1, six sessions starting at 50 kg.
    for (let i = 0; i < 6; i++) {
      const week = Math.floor(i / 3) + 1;
      const c = { ...kg, week };
      const p = prescribe(exercise, progress, c);
      const load = p.load ?? 50;
      loads.push(load);
      progress = progressExercise(
        exercise,
        progress,
        {
          date: addDays(FIRST_MONDAY, i * 2),
          load,
          targetReps: p.reps,
          targetSets: p.targetSets,
          sets: Array.from({ length: p.sets }, () => ({
            reps: p.reps,
            kind: 'working' as const,
            done: true,
          })),
          effort: 'solid',
        },
        c,
      );
    }
    expect(loads).toEqual([50, 52.5, 55, 57.5, 60, 62.5]);
    // 62.5 x 1.10 = 68.75, rounded up to 70.
    expect(prescribe(exercise, progress, { ...kg, week: 3 }).load).toBe(70);
  });
});

describe('other ways a program can go', () => {
  it('holds the load all the way when every session is Hard', () => {
    const { rows } = simulate({ days: MWF, effort: () => 'hard' });
    // Phase 1: stays at 100. Jump: 100 x 1.10 = 110. Phase 2: stays at 110.
    // Jump: 110 x 1.10 = 121, rounded up to 125. Phase 3: stays at 125.
    expect(rows.filter((r) => r.phase === 1).map((r) => r.load)).toEqual(
      Array(6).fill(100),
    );
    expect(rows.filter((r) => r.phase === 2).map((r) => r.load)).toEqual(
      Array(9).fill(110),
    );
    expect(rows.filter((r) => r.phase === 3).map((r) => r.load)).toEqual(
      Array(15).fill(125),
    );
  });

  it('adds two increments after Easy sessions in phases 1 and 2, but one a week in phase 3', () => {
    const { rows } = simulate({ days: MWF, effort: () => 'easy' });
    expect(rows.slice(0, 6).map((r) => r.load)).toEqual([100, 110, 120, 130, 140, 150]);
    // 150 x 1.10 = 165. Phase 2 adds 10 a session: 165 to 245. Then 245 x 1.10 = 269.5 gives 270.
    expect(rows[6].load).toBe(165);
    expect(rows[14].load).toBe(245);
    expect(rows[15].load).toBe(270);
    // Phase 3 adds one increment a week even when every session is Easy.
    expect(rows.slice(15).map((r) => r.load)).toEqual([
      270,
      275,
      275, // week 6
      275,
      280,
      280, // week 7
      280,
      285,
      285, // week 8
      285,
      290,
      290, // week 9
      290,
      295,
      295, // week 10
    ]);
    // One increase per week in phase 3, whatever the rating.
    const weekly = [6, 7, 8, 9, 10].map((w) =>
      rows.filter((r) => r.week === w).map((r) => r.load),
    );
    for (const loads of weekly) expect(new Set(loads.slice(1)).size).toBe(1);
  });

  it('drops 10 percent after two missed sessions in a row, then climbs again', () => {
    // Week 1: the first two sessions hit, then the next two miss.
    const { rows } = simulate({
      days: MWF,
      weeks: 2,
      reps: (target, week, i) => (week === 1 && i >= 1 ? target - 2 : target),
    });
    // Session 1 at 100 (hit, +5), session 2 at 105 (miss), session 3 at 105 (miss: drop to 95).
    expect(rows.slice(0, 4).map((r) => r.load)).toEqual([100, 105, 105, 95]);
    // Week 2 hits again and climbs from 95.
    expect(rows.slice(4).map((r) => r.load)).toEqual([100, 105]);
  });

  it('does not let a failure set that stopped early cost the user progress', () => {
    const { rows } = simulate({ days: MWF, failureReps: 1 });
    const baseline = simulate({ days: MWF }).rows.map((r) => r.load);
    expect(rows.map((r) => r.load)).toEqual(baseline);
  });

  it('applies the factor once when whole weeks and a phase were skipped', () => {
    // Trains weeks 1 and 2 (6 sessions: 100 to 125), then nothing until week 8.
    const { rows } = simulate({ days: MWF, weeks: 8, skipWeeks: [3, 4, 5, 6, 7] });
    expect(rows.slice(0, 6).map((r) => r.load)).toEqual([100, 105, 110, 115, 120, 125]);
    const back = rows[6];
    expect(back).toMatchObject({ week: 8, phase: 3 });
    // 125 x 1.10 = 137.5, rounded up to 140. Not 125 x 1.10 x 1.10 = 151.25.
    expect(back.load).toBe(140);
  });

  it('keeps a missed week from changing anything about the weeks around it', () => {
    const full = simulate({ days: MWF }).rows;
    const gap = simulate({ days: MWF, skipWeeks: [4] }).rows;
    // The program week still follows the calendar: week 4 is missing, weeks 5 on are the same weeks.
    expect(gap.some((r) => r.week === 4)).toBe(false);
    expect(gap.find((r) => r.week === 5)!.phase).toBe(2);
    expect(gap.find((r) => r.week === 6)!.phase).toBe(3);
    expect(gap.filter((r) => r.week === 6).map((r) => r.reps)).toEqual(
      full.filter((r) => r.week === 6).map((r) => r.reps),
    );
    // Fewer sessions in phase 2 means a lighter jump into phase 3.
    expect(gap.find((r) => r.week === 6)!.load).toBeLessThan(
      full.find((r) => r.week === 6)!.load,
    );
  });

  it('follows a Sunday week start: a Sunday session opens a new program week', () => {
    // Thursday and Sunday sessions. With Sunday weeks, each Sunday starts the next week.
    const { rows } = simulate({ days: [3, 6], weekStart: 'sunday', weeks: 3 });
    expect(rows.map((r) => r.date)).toEqual([
      '2026-01-08',
      '2026-01-11',
      '2026-01-15',
      '2026-01-18',
      '2026-01-22',
      '2026-01-25',
    ]);
    expect(rows.map((r) => r.week)).toEqual([1, 2, 2, 3, 3, 4]);
    // Week 2 and week 4 carry the failure set. Monday weeks would have put 01-11 in week 1.
    expect(rows.map((r) => r.failure)).toEqual([false, true, true, false, false, true]);
    const monday = simulate({ days: [3, 6], weekStart: 'monday', weeks: 3 }).rows;
    expect(monday.map((r) => r.week)).toEqual([1, 1, 2, 2, 3, 3]);
  });
});
