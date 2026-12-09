import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../../App';
import { db } from '../../data/db';
import { seedDemoData } from '../../data/demo';
import { completeOnboarding } from '../../data/onboarding';
import { setMeta } from '../../data/repos';
import { todayISO } from '../../domain/dates';
import { defaultDraft } from '../../domain/onboarding';

function renderAt(path = '/progress') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  await completeOnboarding(defaultDraft());
  await setMeta({ lastBackupAt: new Date().toISOString() });
});

describe('Progress tab, Consistency', () => {
  it('shows empty states with no history', async () => {
    renderAt();
    expect(await screen.findByRole('heading', { name: 'Progress' })).toBeInTheDocument();
    expect(
      await screen.findByText('Finish a session to see it here.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Lift: 0 of 3' })).toBeInTheDocument();
    expect(screen.getByText(/Streak: 0 weeks/)).toBeInTheDocument();
  });

  it('shows the month, totals and a streak from demo data', async () => {
    await seedDemoData(todayISO());
    renderAt();
    const totals = await screen.findByText('Lift sessions');
    expect(totals.nextElementSibling?.textContent).not.toBe('0');
    expect(screen.getByRole('list', { name: 'Legend' })).toBeInTheDocument();
    const next = screen.getByRole('button', { name: 'Next month' });
    expect(next).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Previous month' }));
    expect(next).toBeEnabled();
  });
});

describe('Progress tab, Strength', () => {
  it('asks for a first session when there are no lifts', async () => {
    renderAt('/progress?s=strength');
    expect(
      await screen.findByText('Finish a lift session to see your strength charts.'),
    ).toBeInTheDocument();
  });

  it('draws the three lines, records and the muscle chart from demo data', async () => {
    await seedDemoData(todayISO());
    renderAt('/progress?s=strength');
    const picker = await screen.findByRole('combobox', { name: 'Exercise' });
    expect(within(picker).getAllByRole('option').length).toBeGreaterThan(3);
    expect(screen.getByRole('img', { name: /^Estimated 1RM\./ })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /^Best set\./ })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /^Session volume\./ })).toBeInTheDocument();
    fireEvent.change(picker, { target: { value: 'squat' } });
    await waitFor(() =>
      expect(screen.getByRole('img', { name: /^Estimated 1RM\./ })).toBeInTheDocument(),
    );
    expect(
      screen.getByRole('heading', { name: 'Hard sets per muscle' }),
    ).toBeInTheDocument();
  });

  it('switches section from the control', async () => {
    renderAt();
    fireEvent.click(await screen.findByRole('radio', { name: 'Strength' }));
    expect(
      await screen.findByText('Finish a lift session to see your strength charts.'),
    ).toBeInTheDocument();
  });
});
