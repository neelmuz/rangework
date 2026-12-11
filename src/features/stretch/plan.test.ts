import { DEFAULT_SETTINGS } from '../../config/app';
import type {
  Meta,
  StretchExercise,
  StretchFeedback,
  StretchRoutine,
  StretchSession,
} from '../../data/schemas';
import { defaultDraft, draftToRows } from '../../domain/onboarding';
import { totalSeconds } from '../../domain/stretch/routine';
import {
  bandForRegion,
  buildPlan,
  currentWeek,
  lastRegion,
  manualRoutine,
  suggestedRows,
  regionsCoveredByPairing,
  todaysRegion,
  type StretchContext,
} from './plan';

const TODAY = '2026-12-01';

function makeContext(over: Partial<StretchContext> = {}): StretchContext {
  const rows = draftToRows(defaultDraft(), TODAY, '2026-12-01T09:00:00.000Z');
  return {
    settings: rows.settings,
    profile: rows.profile,
    meta: rows.meta,
    feedback: [],
    checkIns: [],
    routines: [],
    sessions: [],
    custom: [],
    ...over,
  };
}

const feedback = (
  week: number,
  region: number,
  rating: StretchFeedback['rating'],
  pain = false,
): StretchFeedback => ({ id: `w${week}-r${region}`, week, region, rating, pain });

const session = (
  id: string,
  date: string,
  region: number,
  extra: Partial<StretchSession> = {},
): StretchSession => ({
  id,
  date,
  region,
  rows: [],
  durationSec: 600,
  completed: true,
  ...extra,
});

describe('currentWeek', () => {
  const meta = (m: Partial<Meta>): Meta => ({ id: 'app', schemaVersion: 1, ...m });

  it('counts 7-day blocks from the stretch start date', () => {
    const m = meta({ stretchStartDate: '2026-12-01' });
    expect(currentWeek(m, '2026-12-01')).toBe(1);
    expect(currentWeek(m, '2026-12-07')).toBe(1);
    expect(currentWeek(m, '2026-12-08')).toBe(2);
    expect(currentWeek(m, '2027-01-12')).toBe(7);
  });

  it('falls back to the program start, then to today', () => {
    expect(currentWeek(meta({ programStartDate: '2026-11-24' }), '2026-12-01')).toBe(2);
    expect(currentWeek(meta({}), '2026-12-01')).toBe(1);
  });

  it('is never below 1, even before the start date', () => {
    expect(currentWeek(meta({ stretchStartDate: '2026-12-10' }), '2026-12-01')).toBe(1);
  });
});

describe('band for a region', () => {
  it('starts at the profile baseline', () => {
    const ctx = makeContext();
    ctx.profile.bands = [0, 1, 2, 3, 0, 1, 2];
    expect([0, 1, 2, 3].map((r) => bandForRegion(ctx, r, 1, TODAY))).toEqual([
      0, 1, 2, 3,
    ]);
  });

  it('changes next week, for that region only', () => {
    const ctx = makeContext({ feedback: [feedback(1, 2, 'hard')] });
    ctx.profile.bands = [1, 1, 2, 1, 1, 1, 1];
    expect(bandForRegion(ctx, 2, 1, TODAY)).toBe(2); // this week: unchanged
    expect(bandForRegion(ctx, 2, 2, TODAY)).toBe(1); // next week: lower
    expect(bandForRegion(ctx, 3, 2, TODAY)).toBe(1); // another region: unchanged
  });

  describe('with a check-in', () => {
    // Stretch week 1 starts 2026-11-03, so 2026-11-17 is week 3 and TODAY is week 5.
    const START = '2026-11-03';
    const checkIn = (date: string, bands: number[]) => ({
      id: `c-${date}`,
      date,
      bands,
      measurements: { unit: 'cm' as const },
    });
    const base = (over: Partial<StretchContext> = {}) => {
      const ctx = makeContext(over);
      ctx.meta.stretchStartDate = START;
      ctx.profile.bands = [1, 1, 1, 1, 1, 1, 1];
      return ctx;
    };

    it('uses the check-in band as the new baseline', () => {
      const ctx = base({ checkIns: [checkIn('2026-11-17', [3, 0, 0, 0, 0, 0, 0])] });
      expect(bandForRegion(ctx, 0, 5, TODAY)).toBe(3);
      expect(bandForRegion(ctx, 1, 5, TODAY)).toBe(0);
    });

    it('ignores feedback from before the check-in', () => {
      const ctx = base({
        feedback: [feedback(2, 0, 'easy'), feedback(3, 0, 'easy')],
        checkIns: [checkIn('2026-11-17', [1, 1, 1, 1, 1, 1, 1])],
      });
      expect(bandForRegion(ctx, 0, 5, TODAY)).toBe(1);
    });

    it('adjusts from the new band with feedback after the check-in', () => {
      const ctx = base({
        feedback: [feedback(4, 0, 'hard')],
        checkIns: [checkIn('2026-11-17', [2, 1, 1, 1, 1, 1, 1])],
      });
      expect(bandForRegion(ctx, 0, 5, TODAY)).toBe(1);
    });

    it('uses the latest check-in on or before today', () => {
      const ctx = base({
        checkIns: [
          checkIn('2026-11-10', [2, 2, 2, 2, 2, 2, 2]),
          checkIn('2026-11-24', [3, 3, 3, 3, 3, 3, 3]),
          checkIn('2026-12-20', [0, 0, 0, 0, 0, 0, 0]),
        ],
      });
      expect(bandForRegion(ctx, 0, 5, TODAY)).toBe(3);
    });
  });
});

describe('buildPlan', () => {
  it('builds the suggested routine for a region', () => {
    const plan = buildPlan(makeContext(), 0, TODAY);
    expect(plan.title).toBe('Front of hips & quads');
    expect(plan.bandName).toBe('Beginner');
    expect(plan.manual).toBe(false);
    expect(plan.week).toBe(1);
    expect(plan.rows).toHaveLength(4); // 15 minutes
    expect(plan.totalSec).toBe(
      totalSeconds(plan.rows, DEFAULT_SETTINGS.stretchWarmupSec),
    );
  });

  it('scales with the session length setting', () => {
    const lengths = ([10, 15, 20] as const).map((m) => {
      const ctx = makeContext();
      ctx.profile.stretchMinutes = m;
      return buildPlan(ctx, 1, TODAY).rows.length;
    });
    expect(lengths).toEqual([3, 4, 5]);
  });

  it('uses a stored edit when it is marked manual', () => {
    const edited: StretchRoutine = {
      region: 0,
      manual: true,
      updatedAt: '2026-12-01T09:00:00.000Z',
      rows: [{ id: 'quad', secs: 20, rest: 0, rounds: 1, sides: ['Left', 'Right'] }],
    };
    const ctx = makeContext({ routines: [edited] });
    const plan = buildPlan(ctx, 0, TODAY);
    expect(plan.manual).toBe(true);
    expect(plan.rows.map((r) => r.id)).toEqual(['quad']);
    expect(manualRoutine(ctx, 0)).toBe(edited);
    // The suggested routine is still available.
    expect(suggestedRows(ctx, 0, TODAY)).toHaveLength(4);
  });

  it('ignores a stored routine that is not manual (from a Kick Range import)', () => {
    const imported: StretchRoutine = {
      region: 0,
      manual: false,
      updatedAt: '2026-12-01T09:00:00.000Z',
      rows: [{ id: 'quad', secs: 20, rest: 0, rounds: 1, sides: ['Left', 'Right'] }],
    };
    const plan = buildPlan(makeContext({ routines: [imported] }), 0, TODAY);
    expect(plan.manual).toBe(false);
    expect(plan.rows).toHaveLength(4);
  });

  it('applies a changed band to the next week', () => {
    const ctx = makeContext({ feedback: [feedback(1, 0, 'easy')] });
    const week1 = buildPlan(ctx, 0, '2026-12-03');
    const week2 = buildPlan(ctx, 0, '2026-12-09');
    expect(week1.bandName).toBe('Beginner');
    expect(week2.bandName).toBe('Intermediate');
    expect(week2.week).toBe(2);
  });

  it('gives longer holds in a higher band', () => {
    const ctx = makeContext();
    ctx.profile.bands = [3, 3, 3, 3, 3, 3, 3];
    ctx.profile.stretchMinutes = 20;
    ctx.settings.stretchWarmupSec = 0;
    const plan = buildPlan(ctx, 1, TODAY);
    expect(plan.bandName).toBe('Athlete / very flexible');
    expect(Math.max(...plan.rows.map((r) => r.secs))).toBeGreaterThan(30);
  });

  it('builds the quick full body routine', () => {
    const plan = buildPlan(makeContext(), 'quick', TODAY);
    expect(plan.region).toBe('quick');
    expect(plan.title).toBe('Quick full body');
    expect(plan.rows).toHaveLength(5);
    expect(plan.manual).toBe(false);
  });

  it('knows custom stretches', () => {
    const custom: StretchExercise = {
      id: 'custom_x1',
      name: 'Neck roll',
      target: 'Neck',
      kind: 'Dynamic',
      secs: 30,
      sides: ['Left', 'Right'],
      cues: ['Tilt gently.'],
      feel: '',
      easy: '',
      avoid: '',
      pose: 'custom',
    };
    const edited: StretchRoutine = {
      region: 2,
      manual: true,
      updatedAt: '2026-12-01T09:00:00.000Z',
      rows: [{ id: 'custom_x1', secs: 30, rest: 0, rounds: 2, sides: ['Left', 'Right'] }],
    };
    const plan = buildPlan(
      makeContext({ custom: [custom], routines: [edited] }),
      2,
      TODAY,
    );
    expect(plan.exercises['custom_x1'].name).toBe('Neck roll');
    expect(plan.totalSec).toBe(totalSeconds(plan.rows, 300));
  });
});

describe('today region', () => {
  it('starts at region 0 when there is no history, goals or not', () => {
    expect(todaysRegion(makeContext())).toBe(0);
    const ctx = makeContext();
    ctx.profile.goalRegions = [4, 2];
    expect(todaysRegion(ctx)).toBe(0);
  });

  it('gives a goal region two turns in each rotation', () => {
    const ctx = makeContext();
    ctx.profile.goalRegions = [4];
    // Queue: 0, 4, 1, 2, 3, 4, 5, 6. After region 3 the next stop is the second 4.
    ctx.sessions = [session('ss-1', '2026-11-30', 3)];
    expect(todaysRegion(ctx)).toBe(4);
    // After a run of 0, 4, 1, 2, 3, 4 the rotation reaches 5.
    ctx.sessions = [0, 4, 1, 2, 3, 4].map((r, i) =>
      session('ss-' + i, '2026-11-0' + (i + 1), r),
    );
    expect(todaysRegion(ctx)).toBe(5);
  });

  it('continues from a region picked by hand', () => {
    const ctx = makeContext();
    ctx.sessions = [session('ss-1', '2026-11-28', 0), session('ss-2', '2026-11-29', 5)];
    expect(todaysRegion(ctx)).toBe(6);
  });

  it('follows the most recent normal session', () => {
    const sessions = [
      session('ss-001', '2026-11-29', 1),
      session('ss-002', '2026-11-30', 3),
      session('ss-003', '2026-11-28', 6),
    ];
    expect(lastRegion(sessions)).toBe(3);
    expect(todaysRegion(makeContext({ sessions }))).toBe(4);
  });

  it('breaks a tie on the same day by id', () => {
    const sessions = [
      session('ss-002', '2026-11-30', 5),
      session('ss-001', '2026-11-30', 2),
    ];
    expect(lastRegion(sessions)).toBe(5);
  });

  it('wraps from region 6 to 0', () => {
    expect(
      todaysRegion(makeContext({ sessions: [session('ss-1', '2026-11-30', 6)] })),
    ).toBe(0);
  });

  it('ignores quick and unfinished sessions', () => {
    const sessions = [
      session('ss-001', '2026-11-28', 2),
      session('ss-002', '2026-11-29', 5, { quick: true }),
      session('ss-003', '2026-11-30', 4, { completed: false }),
    ];
    expect(lastRegion(sessions)).toBe(2);
  });
});

describe('regionsCoveredByPairing', () => {
  const row = (id: string) => ({ id, secs: 30, rest: 0, rounds: 2, sides: ['Both'] });
  const paired = (id: string, date: string, ids: string[], extra: Partial<StretchSession> = {}) =>
    session(id, date, 0, { quick: true, paired: true, rows: ids.map(row), ...extra });
  // 2026-12-01 is a Tuesday. The Monday-start week runs 11-30 to 12-06.

  it('collects the regions of three paired sessions in the week and moves the next region on', () => {
    const ctx = makeContext({
      sessions: [
        paired('a', '2026-11-30', ['lunge']),
        paired('b', '2026-12-01', ['ham']),
        paired('c', '2026-12-01', ['calf', 'catcow']),
      ],
    });
    expect([...regionsCoveredByPairing(ctx, TODAY)].sort()).toEqual([0, 1, 4]);
    // The plain rotation would suggest region 0. Regions 0 and 1 are covered, so region 2.
    expect(todaysRegion(ctx, TODAY)).toBe(2);
  });

  it('ignores sessions that are unfinished, not paired, from another week, or in the future', () => {
    const ctx = makeContext({
      sessions: [
        paired('a', '2026-12-01', ['lunge'], { completed: false }),
        session('b', '2026-12-01', 1, { rows: [row('ham')] }),
        paired('c', '2026-11-29', ['figure']),
        paired('d', '2026-12-03', ['thread']),
        paired('e', '2026-12-01', ['custom_x']),
      ],
    });
    expect(regionsCoveredByPairing(ctx, TODAY).size).toBe(0);
  });

  it('follows the week start setting', () => {
    const base = makeContext();
    const sunday = { ...base, settings: { ...base.settings, weekStart: 'sunday' as const }, sessions: [paired('a', '2026-11-29', ['lunge'])] };
    const monday = { ...sunday, settings: { ...base.settings, weekStart: 'monday' as const } };
    expect(regionsCoveredByPairing(sunday, TODAY).has(0)).toBe(true);
    expect(regionsCoveredByPairing(monday, TODAY).has(0)).toBe(false);
  });
});
