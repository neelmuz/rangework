import { db } from './db';
import { completeOnboarding } from './onboarding';
import { updateProfile } from './repos';
import { suggestedFocus } from './liftContext';
import {
  clearWeekTarget,
  placeSession,
  replanWeek,
  restDay,
  restoreDay,
  setWeekTarget,
  setupWeek,
  skipSession,
} from './weekPlan';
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

const stretchDays = (row: { days: { date: string; track: string }[] }) =>
  row.days.filter((d) => d.track === 'stretch').map((d) => d.date);

describe('editing the week', () => {
  it('a rest day moves its session to the next free day and keeps the count', async () => {
    await liftDone(MON, 'push');
    const before = liftDays(await replanWeek(WED)).map((d) => d.date);
    expect(before).toContain(WED);
    const row = await restDay(WED, WED);
    const after = liftDays(row).map((d) => d.date);
    expect(after).not.toContain(WED);
    expect(after).toHaveLength(2);
    expect(row.days.some((d) => d.date === WED)).toBe(false);
    expect(row.blocked.map((b) => b.track).sort()).toEqual(['lift', 'stretch']);
  });

  it('drops the session when no free day is left, and the count stays', async () => {
    await updateProfile({ liftTarget: 3, tracks: { lift: true, stretch: false } });
    await liftDone(MON, 'push');
    await replanWeek('2026-02-07');
    // Two days left (Sat, Sun). Rest both: nothing can be planned, the target stays 3.
    await restDay('2026-02-07', '2026-02-07');
    const row = await restDay('2026-02-08', '2026-02-07');
    expect(liftDays(row)).toHaveLength(0);
    expect(row.liftTarget).toBeUndefined();
  });

  it('restoring a rest day clears the block and keeps the count', async () => {
    await liftDone(MON, 'push');
    await replanWeek(WED);
    await restDay(WED, WED);
    const row = await restoreDay(WED, WED);
    expect(row.blocked).toEqual([]);
    expect(liftDays(row)).toHaveLength(2);
  });

  it('moves one track only, and keeps the count', async () => {
    await liftDone(MON, 'push');
    await replanWeek(WED);
    const row = await placeSession('lift', '2026-02-07', WED, WED);
    const dates = liftDays(row).map((d) => d.date);
    expect(dates).toContain('2026-02-07');
    expect(dates).not.toContain(WED);
    expect(dates).toHaveLength(2);
    expect(row.pinned).toEqual([{ date: '2026-02-07', track: 'lift' }]);
  });

  it('adding a session on an extra day raises the week count', async () => {
    await liftDone(MON, 'push');
    const planned = liftDays(await replanWeek(WED)).map((d) => d.date);
    const extra = ['2026-02-06', '2026-02-07', '2026-02-08'].find(
      (d) => !planned.includes(d),
    )!;
    const row = await placeSession('lift', extra, WED);
    expect(liftDays(row)).toHaveLength(3);
    expect(row.liftTarget).toBe(4);
  });

  it('skipping a session moves it later and does not return it to the same day', async () => {
    await liftDone(MON, 'push');
    await replanWeek(WED);
    const row = await skipSession('lift', WED, WED);
    expect(liftDays(row).map((d) => d.date)).not.toContain(WED);
    expect(liftDays(row)).toHaveLength(2);
  });

  it('rejects a past day and a day outside this week', async () => {
    await expect(restDay(MON, WED)).rejects.toThrow(/from today/);
    await expect(restDay('2026-02-09', WED)).rejects.toThrow(/from today/);
  });

  it('forgets pins and blocks from days that have passed', async () => {
    await replanWeek(WED);
    await restDay(THU, WED);
    const next = await replanWeek('2026-02-06');
    expect(next.blocked).toEqual([]);
  });

  it('the week setup sets counts, pins days and records when it was done', async () => {
    const row = await setupWeek(
      {
        lift: { count: 3, days: ['2026-02-05', '2026-02-07'] },
        stretch: { count: 2, days: [] },
      },
      WED,
      '2026-02-04T08:00:00.000Z',
    );
    expect(liftDays(row).map((d) => d.date)).toEqual(
      expect.arrayContaining(['2026-02-05', '2026-02-07']),
    );
    expect(liftDays(row)).toHaveLength(3);
    expect(stretchDays(row)).toHaveLength(2);
    expect(row.setUpAt).toBe('2026-02-04T08:00:00.000Z');
    // Running the plan again keeps it.
    expect(await replanWeek(WED)).toEqual(row);
  });

  it('puts stretch on lift days first when both are on', async () => {
    await updateProfile({ liftTarget: 3, stretchTarget: 3, preferredLiftDays: [] });
    const row = await replanWeek(MON);
    const lifts = liftDays(row).map((d) => d.date);
    expect(stretchDays(row).every((d) => lifts.includes(d))).toBe(true);
    expect(stretchDays(row)).toHaveLength(3);
  });

  it('ignores pins for a track that is off', async () => {
    await placeSession('stretch', '2026-02-06', WED);
    await updateProfile({ tracks: { lift: true, stretch: false } });
    expect(stretchDays(await replanWeek(WED))).toEqual([]);
  });
});

describe('review fixes for week edits', () => {
  it('two quick adds each raise the count', async () => {
    await liftDone(MON, 'push');
    await replanWeek(WED);
    await Promise.all([
      placeSession('lift', '2026-02-07', WED),
      placeSession('lift', '2026-02-08', WED),
    ]);
    const row = await replanWeek(WED);
    expect(row.liftTarget).toBe(5);
  });

  it('adding to a track that is off changes nothing', async () => {
    await updateProfile({ tracks: { lift: true, stretch: false } });
    const row = await placeSession('stretch', '2026-02-06', WED);
    expect(row.stretchTarget).toBeUndefined();
    expect(stretchDays(row)).toEqual([]);
  });

  it('keeps pins of a track that is off, and brings them back when it is on', async () => {
    await placeSession('stretch', '2026-02-06', WED);
    await updateProfile({ tracks: { lift: true, stretch: false } });
    const off = await replanWeek(WED);
    expect(off.pinned).toContainEqual({ date: '2026-02-06', track: 'stretch' });
    await updateProfile({ tracks: { lift: true, stretch: true } });
    expect(stretchDays(await replanWeek(WED))).toContain('2026-02-06');
  });

  it('stores no override when the count equals the profile target', async () => {
    const row = await setupWeek(
      { lift: { count: 3, days: [] } },
      WED,
      '2026-02-04T08:00:00.000Z',
    );
    expect(row.liftTarget).toBeUndefined();
    await updateProfile({ liftTarget: 2 });
    expect((await replanWeek(WED)).liftTarget).toBeUndefined();
    expect(liftDays(await replanWeek(WED)).length).toBeLessThanOrEqual(2);
  });
});
