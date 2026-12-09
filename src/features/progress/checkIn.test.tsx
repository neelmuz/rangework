import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../../App';
import { db } from '../../data/db';
import { saveCheckIn } from '../../data/checkIns';
import { seedDemoData } from '../../data/demo';
import { completeOnboarding } from '../../data/onboarding';
import { getSettings, setMeta } from '../../data/repos';
import { todayISO } from '../../domain/dates';
import { defaultDraft } from '../../domain/onboarding';

function renderAt(path: string) {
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

describe('saveCheckIn', () => {
  it('replaces an earlier check-in from the same day', async () => {
    const date = todayISO();
    await saveCheckIn({
      date,
      bands: [0, 0, 0, 0, 0, 0, 0],
      measurements: { unit: 'cm' },
    });
    await saveCheckIn({
      date,
      bands: [2, 2, 2, 2, 2, 2, 2],
      measurements: { unit: 'in' },
    });
    const rows = await db.checkIns.toArray();
    expect(rows).toHaveLength(1);
    expect(rows[0].bands[0]).toBe(2);
  });
});

describe('check-in screen', () => {
  it('saves re-picked bands and measurements, then returns to Flexibility', async () => {
    renderAt('/progress/check-in');
    expect(await screen.findByRole('heading', { name: 'Check-in' })).toBeInTheDocument();
    const advanced = (await screen.findAllByRole('radio', { name: /Advanced/ }))[0];
    fireEvent.click(advanced);
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.change(screen.getByLabelText(/Sit and reach in/), {
      target: { value: '12.5' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save check-in' }));
    await waitFor(async () => expect(await db.checkIns.count()).toBe(1));
    const row = (await db.checkIns.toArray())[0];
    expect(row.bands[0]).toBe(2);
    expect(row.measurements.sitReach).toBe(12.5);
    expect(row.measurements.frontSplit).toBeUndefined();
    expect(
      await screen.findByRole('radio', { name: 'Flexibility', checked: true }),
    ).toBeInTheDocument();
  });

  it('rejects a negative measurement', async () => {
    renderAt('/progress/check-in');
    fireEvent.click(await screen.findByRole('button', { name: 'Next' }));
    fireEvent.change(screen.getByLabelText(/Front split gap in/), {
      target: { value: '-3' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save check-in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Front split gap/);
    expect(await db.checkIns.count()).toBe(0);
  });
});

describe('Flexibility section', () => {
  it('asks for a first stretch session when there is no history', async () => {
    renderAt('/progress?s=flexibility');
    expect(
      await screen.findByText('No check-in yet.', { exact: false }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Start a check-in' })).toHaveAttribute(
      'href',
      '/progress/check-in',
    );
    expect(
      screen.getByText('Add measurements in a check-in to chart them.'),
    ).toBeInTheDocument();
  });

  it('charts bands and measurements from demo data', async () => {
    await seedDemoData(todayISO());
    renderAt('/progress?s=flexibility');
    expect(
      await screen.findByRole('img', { name: /^Hamstrings & calves band\./ }),
    ).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /^Sit and reach\./ })).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /^Side split gap\./ })).toBeNull();
  });
});

describe('check-in reminder setting', () => {
  it('defaults to 4 weeks and saves a change', async () => {
    expect((await getSettings()).checkInWeeks).toBe(4);
    renderAt('/settings/stretch');
    fireEvent.click(await screen.findByRole('radio', { name: '8 weeks' }));
    await waitFor(async () => expect((await getSettings()).checkInWeeks).toBe(8));
  });
});
