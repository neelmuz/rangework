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

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  await completeOnboarding(defaultDraft());
  await updateProfile({ liftTarget: 3 });
  await setMeta({ lastBackupAt: new Date().toISOString() });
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
    fireEvent.click(
      await screen.findByRole('button', { name: 'Decrease This week: lift sessions' }),
    );
    await waitFor(async () =>
      expect((await db.weekPlans.toArray())[0].liftTarget).toBe(2),
    );
    expect(
      await screen.findByRole('group', { name: 'This week: lift sessions' }),
    ).toHaveTextContent('2');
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
