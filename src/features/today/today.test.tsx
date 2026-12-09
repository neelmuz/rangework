import { afterEach, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../../App';
import { db } from '../../data/db';
import { completeOnboarding } from '../../data/onboarding';
import { setMeta, updateProfile } from '../../data/repos';
import { defaultDraft } from '../../domain/onboarding';

function renderToday() {
  return render(
    <MemoryRouter initialEntries={['/today']}>
      <App />
    </MemoryRouter>,
  );
}

// A fixed Wednesday, so the planned day counts do not depend on when the test runs.
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 1, 4, 12, 0, 0));
  await Promise.all(db.tables.map((t) => t.clear()));
  await completeOnboarding(defaultDraft());
  await updateProfile({ liftTarget: 3 });
  await setMeta({ lastBackupAt: new Date().toISOString() });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('Today tab', () => {
  it('shows the week, a lift card and a stretch card', async () => {
    renderToday();
    expect(await screen.findByRole('heading', { name: 'Today' })).toBeInTheDocument();
    expect(await screen.findByText(/^Week 1 · Phase 1: \d+x\d+$/)).toBeInTheDocument();
    const strip = screen.getByRole('list', { name: 'Week' });
    expect(within(strip).getAllByRole('listitem')).toHaveLength(7);
    expect(screen.getByRole('heading', { name: 'Lift' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Stretch' })).toBeInTheDocument();
    expect(screen.getByText('Next: Push')).toBeInTheDocument();
  });

  it('stores a plan and the stepper saves a lower target for this week', async () => {
    renderToday();
    await screen.findByRole('heading', { name: 'Today' });
    await waitFor(async () => expect(await db.weekPlans.count()).toBe(1));
    await waitFor(() =>
      expect(screen.getAllByLabelText(/lift planned/i)).toHaveLength(3),
    );
    fireEvent.click(
      await screen.findByRole('button', { name: 'Decrease This week: lift sessions' }),
    );
    await waitFor(async () =>
      expect((await db.weekPlans.toArray())[0].liftTarget).toBe(2),
    );
    expect(
      await screen.findByRole('group', { name: 'This week: lift sessions' }),
    ).toHaveTextContent('2');
    await waitFor(() =>
      expect(screen.getAllByLabelText(/lift planned/i)).toHaveLength(2),
    );
  });

  it('shows Resume lift while a session is in progress', async () => {
    await db.liftSessions.put({
      id: 'active1',
      date: '2026-02-04',
      location: 'gym',
      focus: 'push',
      startedAt: '2026-02-04T16:00:00.000Z',
      status: 'active',
      exercises: [],
    });
    renderToday();
    expect(
      await screen.findByRole('button', { name: 'Resume lift' }),
    ).toBeInTheDocument();
  });

  it('shows one banner when a backup is overdue', async () => {
    await setMeta({ lastBackupAt: '2020-01-01T00:00:00.000Z' });
    renderToday();
    expect(
      await screen.findByText('Your last backup is out of date.'),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('status')).toHaveLength(1);
  });
});
