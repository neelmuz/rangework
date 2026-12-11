import { render, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../App';
import { db } from './db';
import { completeOnboarding } from './onboarding';
import { defaultDraft } from '../domain/onboarding';

describe('compaction on start', () => {
  it('rolls up old sets once the app is open and idle', async () => {
    await Promise.all(db.tables.map((t) => t.clear()));
    await completeOnboarding(defaultDraft());
    await db.liftSessions.put({
      id: 'old',
      date: '2020-01-02',
      location: 'gym',
      focus: 'push',
      startedAt: '2020-01-02T10:00:00.000Z',
      status: 'done',
      exercises: [{ exerciseId: 'bench' }],
    });
    await db.liftSets.put({ id: 's1', sessionId: 'old', exerciseId: 'bench', order: 0, kind: 'working', reps: 5, load: 100, unit: 'lb', loadKg: 45.36, done: true });
    render(
      <MemoryRouter initialEntries={['/today']}>
        <App />
      </MemoryRouter>,
    );
    await waitFor(async () => expect(await db.liftSummaries.count()).toBe(1), { timeout: 8000 });
    expect(await db.liftSets.count()).toBe(0);
  }, 12000);
});
