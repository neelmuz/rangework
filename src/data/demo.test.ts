import { db } from './db';
import { seedDemoData } from './demo';
import { setHistory } from './liftContext';
import { loadLiftData } from './lift';
import { exercisesWithHistory, prTimeline, sessionSeries } from '../domain/progress';

const TODAY = '2026-02-20';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe('seedDemoData', () => {
  it('writes validated history and is the same every time', async () => {
    const a = await seedDemoData(TODAY);
    const first = await db.liftSets.count();
    const b = await seedDemoData(TODAY);
    expect(b).toEqual(a);
    expect(await db.liftSets.count()).toBe(first);
    expect(a.lift).toBeGreaterThan(20);
    expect(a.stretch).toBeGreaterThan(30);
    expect(await db.checkIns.count()).toBe(2);
    expect((await db.meta.get('app'))?.onboardedAt).toBeDefined();
  });

  it('gives charts a rising series and some records, and nothing in the future', async () => {
    await seedDemoData(TODAY);
    const data = await loadLiftData();
    const history = setHistory(data.sessions, data.sets);
    expect(exercisesWithHistory(history)).toContain('chest_press');
    const series = sessionSeries(history, 'chest_press');
    expect(series.length).toBeGreaterThan(5);
    expect(series.at(-1)!.e1rm!).toBeGreaterThan(series[0].e1rm!);
    expect(prTimeline(history, 'chest_press').length).toBeGreaterThan(0);
    expect(data.sessions.every((s) => s.date <= TODAY)).toBe(true);
  });
});
