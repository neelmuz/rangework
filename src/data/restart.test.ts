import { db } from './db';
import { completeOnboarding } from './onboarding';
import { loadLiftData, restartProgram } from './lift';
import { liftWeek } from './liftContext';
import { setMeta } from './repos';
import { defaultDraft } from '../domain/onboarding';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  await completeOnboarding(defaultDraft());
});

describe('restartProgram', () => {
  it('sets week 1 today, resets phase and keeps loads and history', async () => {
    await setMeta({ liftStartDate: '2026-09-01' });
    await db.exerciseState.put({
      exerciseId: 'squat',
      unit: 'lb',
      load: 185,
      loadKg: 83.9,
      progress: 0,
      stallCount: 1,
      notes: 'keep',
      phase: 3,
      lastWorkingLoad: 175,
      lastIncreaseDate: '2026-11-20',
    });
    await db.liftSessions.put({
      id: 's1',
      date: '2026-11-20',
      location: 'gym',
      focus: 'legs',
      startedAt: '2026-11-20T10:00:00.000Z',
      status: 'done',
      exercises: [],
    });
    expect(liftWeek((await loadLiftData()).meta, '2026-12-09', 'monday')).toBeGreaterThan(
      10,
    );

    await restartProgram('2026-12-09');

    const data = await loadLiftData();
    expect(liftWeek(data.meta, '2026-12-09', 'monday')).toBe(1);
    const row = await db.exerciseState.get('squat');
    expect(row?.load).toBe(185);
    expect(row?.lastWorkingLoad).toBe(185);
    expect(row?.phase).toBe(1);
    expect(row?.stallCount).toBe(0);
    expect(row?.lastIncreaseDate).toBeUndefined();
    expect(row?.notes).toBe('keep');
    expect(await db.liftSessions.count()).toBe(1);
  });

  it('refuses while a session is in progress', async () => {
    await db.liftSessions.put({
      id: 's2',
      date: '2026-12-09',
      location: 'gym',
      focus: 'push',
      startedAt: '2026-12-09T10:00:00.000Z',
      status: 'active',
      exercises: [],
    });
    await expect(restartProgram('2026-12-09')).rejects.toThrow(/in progress/);
  });
});
