import { addDays, daysBetween } from '../dates';
import { planWeek, type PlanInput } from './week';

// The week of Monday 2026-02-02.
const MON = '2026-02-02';
const TUE = '2026-02-03';
const WED = '2026-02-04';
const THU = '2026-02-05';
const FRI = '2026-02-06';
const SAT = '2026-02-07';
const SUN = '2026-02-08';

const plan = (over: Partial<PlanInput> = {}) =>
  planWeek({
    track: 'lift',
    weekStart: 'monday',
    today: MON,
    target: 3,
    preferredDays: [],
    doneDates: [],
    previous: [],
    ...over,
  });

const adjacentPairs = (days: string[]) =>
  days.filter((d, i) => i > 0 && daysBetween(days[i - 1], d) === 1).length;

describe('planWeek: spreading sessions', () => {
  it.each([
    [1, [MON]],
    [2, [MON, THU]],
    [3, [MON, WED, FRI]],
    [4, [MON, WED, FRI, SUN]], // no back-to-back lifts
  ])('lift target %i from Monday', (target, expected) => {
    const result = plan({ target });
    expect(result.days).toEqual(expected);
    expect(result.remaining).toBe(target);
    expect(result.shortfall).toBe(0);
  });

  it('keeps lift days apart when there is room, whatever day it starts', () => {
    for (let i = 0; i < 7; i++) {
      const today = addDays(MON, i);
      const open = 7 - i;
      for (let target = 1; target <= 3; target++) {
        const days = plan({ today, target }).days;
        if (target <= Math.ceil(open / 2)) {
          expect(adjacentPairs(days), `${today} x${target}`).toBe(0);
        }
      }
    }
  });

  it('puts as few lifts back to back as it can when the week is full', () => {
    const five = plan({ target: 5 }).days;
    expect(five).toHaveLength(5);
    expect(adjacentPairs(five)).toBeLessThanOrEqual(2);
    expect(plan({ target: 7 }).days).toEqual([MON, TUE, WED, THU, FRI, SAT, SUN]);
  });

  it('does not worry about back to back days for stretching', () => {
    expect(plan({ track: 'stretch', target: 4 }).days).toEqual([MON, TUE, THU, SAT]);
    expect(plan({ track: 'stretch', target: 7 }).days).toHaveLength(7);
    expect(plan({ track: 'stretch', target: 3 }).days).toEqual([MON, WED, FRI]);
  });

  it('starts from today and never plans a past day', () => {
    const result = plan({ today: WED, target: 3 });
    expect(result.days.every((d) => d >= WED && d <= SUN)).toBe(true);
    expect(result.days).toEqual([WED, FRI, SUN]);
  });

  it('plans nothing for a target of 0 and rounds a fraction down', () => {
    expect(plan({ target: 0 })).toEqual({ days: [], remaining: 0, shortfall: 0 });
    expect(plan({ target: 2.9 }).days).toHaveLength(2);
    expect(plan({ target: -1 }).remaining).toBe(0);
  });
});

describe('planWeek: what is already done', () => {
  it('counts sessions done this week against the target', () => {
    // One session done on Monday. Today is Tuesday, so two are left. Wednesday is not next to Monday.
    const result = plan({ today: TUE, doneDates: [MON] });
    expect(result.remaining).toBe(2);
    expect(result.days).toEqual([WED, FRI]);
  });

  it('keeps a lift away from the day after a lift that was done', () => {
    // Done Monday, target 2: one is left. Tuesday would be back to back, so it is Wednesday.
    const result = plan({ today: TUE, target: 2, doneDates: [MON] });
    expect(result.remaining).toBe(1);
    expect(result.days).toEqual([WED]);
    // Stretching has no such rule, so it takes the first open day.
    expect(
      plan({ track: 'stretch', today: TUE, target: 2, doneDates: [MON] }).days,
    ).toEqual([TUE]);
  });

  it('does not offer today when a session was already done today', () => {
    const result = plan({ today: WED, doneDates: [WED] });
    expect(result.days.every((d) => d > WED)).toBe(true);
    expect(result.remaining).toBe(2);
    expect(result.days).toEqual([FRI, SUN]);
  });

  it('still offers today if the session done today was another track', () => {
    // The done dates passed in belong to this track only.
    expect(plan({ today: WED, doneDates: [] }).days[0]).toBe(WED);
  });

  it('counts two sessions on one day as two', () => {
    expect(plan({ today: THU, target: 3, doneDates: [MON, MON] }).remaining).toBe(1);
  });

  it('plans nothing once the target is met, or beaten', () => {
    expect(plan({ today: THU, doneDates: [MON, WED, THU] })).toEqual({
      days: [],
      remaining: 0,
      shortfall: 0,
    });
    expect(plan({ today: FRI, doneDates: [MON, TUE, WED, THU] }).remaining).toBe(0);
  });

  it('ignores sessions from other weeks', () => {
    expect(
      plan({ today: TUE, doneDates: ['2026-01-30', '2026-01-31', '2026-02-09'] })
        .remaining,
    ).toBe(3);
  });

  it('reports a shortfall when the days left cannot hold the sessions', () => {
    const result = plan({ today: SAT, target: 3 });
    expect(result.days).toEqual([SAT, SUN]);
    expect(result.remaining).toBe(3);
    expect(result.shortfall).toBe(1);
  });

  it('has no days at all when today is Sunday and its session is done', () => {
    const result = plan({ today: SUN, doneDates: [SUN] });
    expect(result.days).toEqual([]);
    expect(result.remaining).toBe(2);
    expect(result.shortfall).toBe(2);
  });
});

describe('planWeek: re-planning', () => {
  it('keeps the plan as it was when nothing has changed', () => {
    const monday = plan({ target: 3 });
    expect(monday.days).toEqual([MON, WED, FRI]);
    // Monday's session is done. Tuesday's plan is the rest of the same plan.
    const tuesday = plan({ today: TUE, doneDates: [MON], previous: monday.days });
    expect(tuesday.days).toEqual([WED, FRI]);
    const wednesday = plan({ today: WED, doneDates: [MON, WED], previous: tuesday.days });
    expect(wednesday.days).toEqual([FRI]);
  });

  it('moves a missed day forward without touching the days that are still ahead', () => {
    // Planned Mon, Wed, Fri. Monday was missed and it is now Tuesday.
    const result = plan({ today: TUE, previous: [MON, WED, FRI] });
    expect(result.remaining).toBe(3);
    expect(result.days).toEqual([WED, FRI, SUN]);
  });

  it('handles a week where the first two planned days were missed', () => {
    const result = plan({ today: THU, previous: [MON, WED, FRI] });
    // Three left, four open days. Friday stays. Thursday and Saturday touch Friday.
    expect(result.days).toHaveLength(3);
    expect(result.days).toContain(FRI);
    expect(result.shortfall).toBe(0);
  });

  it('lowers the remaining count when a session is done on an unplanned day', () => {
    // Planned Mon, Wed, Fri. The user lifted on Tuesday and it is now Wednesday.
    const result = plan({ today: WED, doneDates: [TUE], previous: [MON, WED, FRI] });
    expect(result.remaining).toBe(2);
    // Wednesday is next to Tuesday's lift, so it is let go. Friday stays.
    expect(result.days).toEqual([FRI, SUN]);
  });

  it('drops the latest days first when the target goes down mid-week (3 to 2)', () => {
    const before = plan({ today: TUE, doneDates: [MON], previous: [MON, WED, FRI] });
    expect(before.days).toEqual([WED, FRI]);
    const after = plan({
      today: TUE,
      target: 2,
      doneDates: [MON],
      previous: before.days,
    });
    expect(after.remaining).toBe(1);
    expect(after.days).toEqual([WED]);
  });

  it('adds a day when the target goes back up (2 to 3)', () => {
    const lower = plan({ today: TUE, target: 2, doneDates: [MON], previous: [WED, FRI] });
    expect(lower.days).toEqual([WED]);
    const up = plan({ today: TUE, target: 3, doneDates: [MON], previous: lower.days });
    expect(up.remaining).toBe(2);
    expect(up.days).toContain(WED);
    expect(up.days).toHaveLength(2);
    expect(adjacentPairs(up.days)).toBe(0);
  });

  it('can go from 3 to 5 and back without losing days that are still planned', () => {
    const three = plan({ target: 3 });
    const five = plan({ target: 5, previous: three.days });
    expect(five.days).toHaveLength(5);
    for (const d of three.days) expect(five.days).toContain(d);
    const back = plan({ target: 3, previous: five.days });
    expect(back.days).toHaveLength(3);
    // The earliest planned days are the ones that stay.
    expect(back.days).toEqual(five.days.slice(0, 3));
  });

  it('ignores previous days that are in the past, in another week, or repeated', () => {
    const result = plan({
      today: WED,
      target: 2,
      previous: [MON, MON, '2026-01-28', '2026-02-12', FRI, FRI],
    });
    expect(result.days).toContain(FRI);
    expect(result.days).toHaveLength(2);
    expect(new Set(result.days).size).toBe(2);
  });

  it('is the same every time it is asked', () => {
    const input = { today: TUE, doneDates: [MON], previous: [WED, FRI] };
    expect(plan(input)).toEqual(plan(input));
  });

  it('does not change the lists it is given', () => {
    const previous = [FRI, WED];
    const doneDates = [MON];
    plan({ today: TUE, previous, doneDates });
    expect(previous).toEqual([FRI, WED]);
    expect(doneDates).toEqual([MON]);
  });
});

describe('planWeek: preferred weekdays', () => {
  const MWF = [0, 2, 4];

  it('uses the preferred days', () => {
    expect(plan({ preferredDays: MWF }).days).toEqual([MON, WED, FRI]);
    expect(plan({ preferredDays: [1, 3, 5] }).days).toEqual([TUE, THU, SAT]);
  });

  it('takes the earliest preferred days when there are more of them than sessions', () => {
    expect(plan({ preferredDays: MWF, target: 2 }).days).toEqual([MON, WED]);
    expect(plan({ preferredDays: MWF, target: 1 }).days).toEqual([MON]);
  });

  it('beats the days planned before, so editing the preferred days changes the plan', () => {
    const spread = plan({ target: 3 });
    expect(spread.days).toEqual([MON, WED, FRI]);
    const preferred = plan({
      target: 3,
      previous: spread.days,
      preferredDays: [1, 3, 5],
    });
    expect(preferred.days).toEqual([TUE, THU, SAT]);
  });

  it('skips a preferred day that is gone and fills from the days left', () => {
    // Preferred Mon, Wed, Fri. It is Thursday and none was done.
    const result = plan({ today: THU, preferredDays: MWF });
    expect(result.days).toHaveLength(3);
    expect(result.days).toContain(FRI);
  });

  it('uses fewer preferred days when some were done', () => {
    expect(plan({ today: TUE, preferredDays: MWF, doneDates: [MON] }).days).toEqual([
      WED,
      FRI,
    ]);
  });

  it('falls back to spreading when no preferred day is left', () => {
    const result = plan({ today: SAT, preferredDays: [0, 2], target: 1 });
    expect(result.days).toHaveLength(1);
    expect(result.days[0] >= SAT).toBe(true);
  });

  it('reads weekdays the same way whatever the week starts on', () => {
    // 0 is Monday even when the week starts on Sunday.
    const result = plan({
      weekStart: 'sunday',
      today: '2026-02-01',
      preferredDays: [0, 2, 4],
    });
    expect(result.days).toEqual([MON, WED, FRI]);
  });
});

describe('planWeek: the week start day', () => {
  it('runs Sunday to Saturday when weeks start on Sunday', () => {
    // Sunday 2026-02-01 starts the week. Three sessions spread over 7 open days.
    const result = plan({ weekStart: 'sunday', today: '2026-02-01', target: 3 });
    expect(result.days).toEqual(['2026-02-01', '2026-02-03', '2026-02-05']);
  });

  it('counts Sunday as the end of a Monday week and the start of the next in a Sunday week', () => {
    expect(plan({ today: SUN, target: 3 }).days).toEqual([SUN]);
    const sundayWeeks = plan({ weekStart: 'sunday', today: SUN, target: 3 });
    expect(sundayWeeks.days[0]).toBe(SUN);
    expect(sundayWeeks.days).toHaveLength(3);
  });
});

describe('planWeek: properties', () => {
  it('always returns sorted, unique, open days, and the counts add up', () => {
    for (const weekStart of ['monday', 'sunday'] as const) {
      for (let offset = 0; offset < 7; offset++) {
        const today = addDays(weekStart === 'monday' ? MON : '2026-02-01', offset);
        for (const track of ['lift', 'stretch'] as const) {
          for (let target = 0; target <= 7; target++) {
            for (let doneCount = 0; doneCount <= 2; doneCount++) {
              const doneDates = Array.from({ length: doneCount }, (_, i) =>
                addDays(
                  weekStart === 'monday' ? MON : '2026-02-01',
                  Math.max(0, offset - 1 - i),
                ),
              ).filter((d) => d < today);
              const result = planWeek({
                track,
                weekStart,
                today,
                target,
                preferredDays: [],
                doneDates,
                previous: [],
              });
              const label = `${weekStart} ${track} day+${offset} target ${target} done ${doneCount}`;
              expect(result.days, label).toEqual([...result.days].sort());
              expect(new Set(result.days).size, label).toBe(result.days.length);
              expect(
                result.days.every((d) => d >= today),
                label,
              ).toBe(true);
              expect(result.days.length + result.shortfall, label).toBe(result.remaining);
              expect(result.remaining, label).toBe(
                Math.max(0, target - doneDates.length),
              );
            }
          }
        }
      }
    }
  });
});

describe('planWeek: a target that is not a number', () => {
  it.each([Number.NaN, Infinity, -Infinity])(
    'plans nothing for a target of %f',
    (target) => {
      expect(plan({ target })).toEqual({ days: [], remaining: 0, shortfall: 0 });
    },
  );

  it('copes with a very large target by filling the days that are left', () => {
    const result = plan({ target: 1e9, track: 'stretch' });
    expect(result.days).toHaveLength(7);
    expect(result.shortfall).toBe(1e9 - 7);
  });
});

describe('planWeek: pinned, blocked and shared days', () => {
  it('keeps a pinned day and plans the rest around it', () => {
    const r = plan({ target: 3, pinned: [SAT] });
    expect(r.days).toContain(SAT);
    expect(r.days).toHaveLength(3);
  });

  it('a pin above the target raises the count', () => {
    const r = plan({ target: 1, pinned: [TUE, THU] });
    expect(r.days).toEqual([TUE, THU]);
    expect(r.remaining).toBe(2);
  });

  it('never uses a blocked day', () => {
    const r = plan({ target: 3, blocked: [MON, WED, FRI] });
    expect(r.days).toHaveLength(3);
    for (const d of [MON, WED, FRI]) expect(r.days).not.toContain(d);
  });

  it('plans fewer days when too few are open', () => {
    const r = plan({ today: SAT, target: 3, blocked: [SAT] });
    expect(r.days).toEqual([SUN]);
    expect(r.shortfall).toBeGreaterThan(0);
  });

  it('puts stretch on the shared lift days first', () => {
    const r = plan({ track: 'stretch', target: 2, together: [MON, WED, FRI] });
    expect(r.days.every((d) => [MON, WED, FRI].includes(d))).toBe(true);
    expect(r.days).toHaveLength(2);
  });

  it('adds days beyond the shared ones when stretch is higher', () => {
    const r = plan({ track: 'stretch', target: 5, together: [MON, WED] });
    expect(r.days).toEqual(expect.arrayContaining([MON, WED]));
    expect(r.days).toHaveLength(5);
  });
});
