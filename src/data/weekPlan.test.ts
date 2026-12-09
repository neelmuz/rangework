import { db } from './db';
import { completeOnboarding } from './onboarding';
import { updateProfile } from './repos';
import { suggestedFocus } from './liftContext';
import { clearWeekTarget, replanWeek, setWeekTarget } from './weekPlan';
import { defaultDraft } from '../domain/onboarding';

// Week of Monday 2026-02-02.
const MON = '2026-02-02';
const WED = '2026-02-04';
const THU = '2026-02-05';

async function liftDone(date: string, focus: 'push' | 'legs' | 'pull') {
  await db.liftSessions.put({
    id: `s-${date}`,
    date,
    location: 'gym',
    focus,
    startedAt: `${date}T09:00:00.000Z`,
    endedAt: `${date}T10:00:00.000Z`,
    status: 'done',
    exercises: [],
  });
}

const liftDays = (row: { days: { date: string; track: string }[] }) =>
  row.days.filter((d) => d.track === 'lift');

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  await completeOnboarding(defaultDraft());
  await updateProfile({ liftTarget: 3, preferredLiftDays: [] });
});

describe('replanWeek', () => {
  it('stores the week row and gives the same row when run again', async () => {
    await liftDone(MON, 'push');
    const a = await replanWeek(WED);
    const b = await replanWeek(WED);
    expect(a.weekStart).toBe(MON);
    expect(b).toEqual(a);
    expect(await db.weekPlans.count()).toBe(1);
  });

  it('lowering the lift target from 3 to 2 mid-week drops a planned day, and 3 brings it back', async () => {
    await liftDone(MON, 'push');
    expect(liftDays(await replanWeek(WED))).toHaveLength(2);
    const two = await setWeekTarget('lift', 2, WED);
    expect(liftDays(two)).toHaveLength(1);
    expect(two.liftTarget).toBe(2);
    expect(liftDays(await setWeekTarget('lift', 3, WED))).toHaveLength(2);
    const cleared = await clearWeekTarget('lift', WED);
    expect(cleared.liftTarget).toBeUndefined();
    expect(liftDays(cleared)).toHaveLength(2);
  });

  it('a missed planned day is dropped, its session moves later, and the next focus stays', async () => {
    await liftDone(MON, 'push');
    const onWed = await replanWeek(WED);
    expect(liftDays(onWed).map((x) => x.date)).toEqual([WED, '2026-02-06']);
    // Nothing is done on Wednesday. The app opens on Thursday.
    const onThu = await replanWeek(THU);
    const dates = liftDays(onThu).map((x) => x.date);
    expect(dates).not.toContain(WED);
    expect(dates).toEqual(['2026-02-06', '2026-02-08']);
    const sessions = await db.liftSessions.toArray();
    expect(suggestedFocus(sessions)).toBe('legs');
  });

  it('a missed preferred day keeps the other preferred day and moves its session to the next open day', async () => {
    // Preferred: Wednesday (2) and Saturday (5).
    await updateProfile({ liftTarget: 2, preferredLiftDays: [2, 5] });
    expect(liftDays(await replanWeek(WED)).map((x) => x.date)).toEqual([
      WED,
      '2026-02-07',
    ]);
    expect(liftDays(await replanWeek(THU)).map((x) => x.date)).toEqual([
      THU,
      '2026-02-07',
    ]);
  });

  it('a session on an unplanned day lowers what remains', async () => {
    await liftDone(MON, 'push');
    await replanWeek(WED);
    await liftDone(THU, 'legs');
    const row = await replanWeek(THU);
    expect(liftDays(row)).toHaveLength(1);
  });

  it('counts a quick stretch session as a stretch day', async () => {
    await db.stretchSessions.put({
      id: 'q1',
      date: WED,
      region: 0,
      quick: true,
      rows: [],
      durationSec: 300,
      completed: true,
    });
    await updateProfile({ stretchTarget: 1 });
    const row = await replanWeek(WED);
    expect(row.days.filter((d) => d.track === 'stretch')).toHaveLength(0);
  });
});
