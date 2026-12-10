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
      expect(screen.getAllByRole('img', { name: /lift planned/i })).toHaveLength(3),
    );
    fireEvent.click(
      await screen.findByRole('button', { name: 'Decrease Lift sessions this week' }),
    );
    await waitFor(async () =>
      expect((await db.weekPlans.toArray())[0].liftTarget).toBe(2),
    );
    expect(
      await screen.findByRole('group', { name: 'Lift sessions this week' }),
    ).toHaveTextContent('2');
    await waitFor(() =>
      expect(screen.getAllByRole('img', { name: /lift planned/i })).toHaveLength(2),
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

describe('Today day sheet and week plan', () => {
  it('opens a day, rests it, and the session moves off that day', async () => {
    renderToday();
    await waitFor(() =>
      expect(
        screen.getAllByRole('img', { name: /lift planned/i }).length,
      ).toBeGreaterThan(0),
    );
    fireEvent.click(screen.getByRole('button', { name: /^Open Wed/ }));
    const sheet = await screen.findByRole('dialog');
    expect(within(sheet).getByText('Lift planned.')).toBeInTheDocument();
    fireEvent.click(within(sheet).getByRole('button', { name: 'Make it a rest day' }));
    await waitFor(async () => {
      const row = (await db.weekPlans.toArray())[0];
      expect(row.days.some((d) => d.date === '2026-02-04')).toBe(false);
      expect(row.days.filter((d) => d.track === 'lift')).toHaveLength(3);
    });
    expect(await within(sheet).findByText('Rest day.')).toBeInTheDocument();
  });

  it('shows what was done on a past day, with a summary link', async () => {
    await db.liftSessions.put({
      id: 'done1',
      date: '2026-02-02',
      location: 'gym',
      focus: 'push',
      startedAt: '2026-02-02T09:00:00.000Z',
      endedAt: '2026-02-02T10:00:00.000Z',
      status: 'done',
      exercises: [],
    });
    renderToday();
    await screen.findByRole('heading', { name: 'Today' });
    fireEvent.click(await screen.findByRole('button', { name: /^Open Mon/ }));
    const sheet = await screen.findByRole('dialog');
    expect(within(sheet).getByText(/Lift done: Push/)).toBeInTheDocument();
    expect(within(sheet).getByRole('link', { name: 'See summary' })).toBeInTheDocument();
    expect(within(sheet).queryByRole('button', { name: /rest day/i })).toBeNull();
  });

  it('says nothing was logged on an empty past day', async () => {
    renderToday();
    await screen.findByRole('heading', { name: 'Today' });
    fireEvent.click(await screen.findByRole('button', { name: /^Open Tue/ }));
    expect(await screen.findByText('Nothing logged.')).toBeInTheDocument();
  });

  it('offers Plan this week until it is saved, and saving hides it', async () => {
    renderToday();
    fireEvent.click(await screen.findByRole('button', { name: 'Plan' }));
    const sheet = await screen.findByRole('dialog', { name: 'Plan this week' });
    fireEvent.click(
      within(sheet).getByRole('button', { name: /^Lift sessions on .*Fri/ }),
    );
    fireEvent.click(within(sheet).getByRole('button', { name: 'Save' }));
    await waitFor(async () => {
      const row = (await db.weekPlans.toArray())[0];
      expect(row.setUpAt).toBeTruthy();
      expect(row.days).toContainEqual({ date: '2026-02-06', track: 'lift' });
    });
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Plan' })).toBeNull(),
    );
    expect(screen.getByRole('button', { name: 'Edit week' })).toBeInTheDocument();
  });
});
