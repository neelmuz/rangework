import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from './App';
import fixture from './data/__fixtures__/kick-range-1.2.json';
import { db } from './data/db';
import { completeOnboarding } from './data/onboarding';
import { getMeta, getSettings, saveSettings } from './data/repos';
import { TABLE_NAMES } from './data/schemas';
import { defaultDraft } from './domain/onboarding';

function renderApp(path = '/today') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

function mockStorage() {
  const persist = vi.fn(async () => true);
  Object.defineProperty(navigator, 'storage', {
    configurable: true,
    value: { persist, persisted: async () => true },
  });
  return persist;
}

async function onboard() {
  await completeOnboarding(defaultDraft());
}

function jsonFile(value: unknown, name = 'backup.json') {
  return new File([JSON.stringify(value)], name, { type: 'application/json' });
}

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  document.documentElement.removeAttribute('data-theme');
});

afterEach(() => {
  Reflect.deleteProperty(navigator, 'storage');
});

describe('onboarding gate', () => {
  it('shows onboarding on a fresh install and hides the tab bar', async () => {
    renderApp();
    expect(await screen.findByText('Step 1 of 8')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Units and week' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Main' })).not.toBeInTheDocument();
  });

  it('runs once: skipping every step saves defaults and shows the app', async () => {
    const persist = mockStorage();
    renderApp();
    await screen.findByText('Step 1 of 8');

    for (let step = 1; step <= 7; step++) {
      fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
      await screen.findByText(`Step ${step + 1} of 8`);
    }
    expect(screen.queryByRole('button', { name: 'Skip' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Finish' }));

    expect(await screen.findByRole('navigation', { name: 'Main' })).toBeInTheDocument();
    expect(screen.queryByText(/Step \d of 8/)).not.toBeInTheDocument();

    const meta = await getMeta();
    expect(meta.onboardedAt).toBeDefined();
    expect((await getSettings()).units).toBe('lb');
    expect((await db.profile.get('me'))?.liftTarget).toBe(3);
    expect(persist).toHaveBeenCalledTimes(1);
  });

  it('saves the answers that were changed', async () => {
    mockStorage();
    renderApp();
    await screen.findByText('Step 1 of 8');
    fireEvent.click(screen.getByRole('radio', { name: 'Kilograms (kg)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByText('Step 2 of 8');
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    // The choice is still there after going back.
    expect(await screen.findByRole('radio', { name: 'Kilograms (kg)' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    for (let i = 0; i < 7; i++) {
      fireEvent.click(screen.getByRole('button', { name: i === 0 ? 'Next' : 'Skip' }));
      await screen.findByText(`Step ${i + 2} of 8`);
    }
    fireEvent.click(screen.getByRole('button', { name: 'Finish' }));
    await screen.findByRole('navigation', { name: 'Main' });
    expect((await getSettings()).units).toBe('kg');
  });

  it('does not show onboarding to a returning user', async () => {
    await onboard();
    renderApp();
    expect(await screen.findByRole('navigation', { name: 'Main' })).toBeInTheDocument();
    expect(screen.queryByText(/Step \d of 8/)).not.toBeInTheDocument();
  });
});

describe('settings', () => {
  it('lists the sections', async () => {
    await onboard();
    renderApp('/settings');
    const nav = await screen.findByRole('navigation', { name: 'Settings sections' });
    const names = within(nav)
      .getAllByRole('link')
      .map((a) => a.textContent);
    expect(names).toEqual([
      'Appearance',
      'Units and increments',
      'Goals and schedule',
      'Stretch',
      'Program',
      'Exercises',
      'Home equipment',
      'Data and backup',
      'About',
    ]);
  });

  it('saves a unit change and a week start change', async () => {
    await onboard();
    renderApp('/settings/units');
    fireEvent.click(await screen.findByRole('radio', { name: 'Kilograms (kg)' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Sunday' }));
    await waitFor(async () => {
      const s = await getSettings();
      expect(s.units).toBe('kg');
      expect(s.weekStart).toBe('sunday');
    });
    // Increments now show the kg choices.
    expect(screen.getByText('Load increments (kg)')).toBeInTheDocument();
  });

  it('saves an increment per unit without touching the other unit', async () => {
    await onboard();
    renderApp('/settings/units');
    const group = await screen.findByRole('radiogroup', { name: 'Lower body compounds' });
    fireEvent.click(within(group).getByRole('radio', { name: '15 lb' }));
    await waitFor(async () => {
      const s = await getSettings();
      expect(s.increments.lb.lower_compound).toBe(15);
      expect(s.increments.kg.lower_compound).toBe(5);
    });
  });

  it('applies the theme choice to the page', async () => {
    await onboard();
    renderApp('/settings/appearance');
    fireEvent.click(await screen.findByRole('radio', { name: 'Dark' }));
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('dark'));
    fireEvent.click(screen.getByRole('radio', { name: 'Match device' }));
    await waitFor(() => expect(document.documentElement.dataset.theme).toBeUndefined());
  });

  it('saves stretch settings and switches', async () => {
    await onboard();
    renderApp('/settings/stretch');
    fireEvent.click(await screen.findByRole('radio', { name: '20 min' }));
    fireEvent.click(screen.getByRole('button', { name: 'Increase default hold' }));
    fireEvent.click(screen.getByRole('switch', { name: /Chime/ }));
    await waitFor(async () => {
      const s = await getSettings();
      expect(s.defaultHoldSec).toBe(35);
      expect(s.sound).toBe(false);
      expect((await db.profile.get('me'))?.stretchMinutes).toBe(20);
    });
  });

  it('keeps dumbbell limits in step with a unit change', async () => {
    await completeOnboarding({
      ...defaultDraft(),
      equipmentKeys: ['dumbbell'],
      dumbbellMax: 50,
      dumbbellStep: 5,
    });
    renderApp('/settings/units');
    fireEvent.click(await screen.findByRole('radio', { name: 'Kilograms (kg)' }));
    await waitFor(async () => {
      const eq = (await db.profile.get('me'))?.equipment;
      expect(eq?.unit).toBe('kg');
      expect(eq?.dumbbellMax).toBe(22.5);
      expect(eq?.dumbbellStep).toBe(2.5);
    });
  });

  it('shows the not-medical-advice line and the sources in About', async () => {
    await onboard();
    renderApp('/settings/about');
    expect(await screen.findByText(/not medical advice/)).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /Mayo Clinic/ }).length).toBeGreaterThan(
      0,
    );
  });
});

describe('data screen', () => {
  async function seedLift() {
    await db.liftSessions.put({
      id: 'ls1',
      date: '2026-12-08',
      location: 'gym',
      focus: 'push',
      startedAt: '2026-12-08T09:00:00.000Z',
      status: 'done',
      exercises: [],
    });
  }

  it('keeps the reset button disabled until the word is typed, then shows onboarding again', async () => {
    await onboard();
    await seedLift();
    renderApp('/settings/data');
    fireEvent.click(await screen.findByRole('button', { name: 'Reset app' }));

    const confirm = await screen.findByRole('button', { name: 'Delete everything' });
    expect(confirm).toBeDisabled();
    const input = screen.getByLabelText('Type reset to confirm');
    fireEvent.change(input, { target: { value: 'rese' } });
    expect(confirm).toBeDisabled();
    fireEvent.change(input, { target: { value: 'reset' } });
    expect(confirm).toBeEnabled();
    fireEvent.click(confirm);

    expect(await screen.findByText('Step 1 of 8')).toBeInTheDocument();
    expect(await db.liftSessions.count()).toBe(0);
  });

  it('names the bad section when an imported file is invalid', async () => {
    await onboard();
    renderApp('/settings/data');
    const input = await screen.findByLabelText('Backup file');
    const data = Object.fromEntries(TABLE_NAMES.map((t) => [t, []]));
    (data as Record<string, unknown[]>).liftSets = [{ id: 'x', reps: 'ten' }];
    fireEvent.change(input, {
      target: {
        files: [
          jsonFile({
            app: 'Rangework',
            schemaVersion: 1,
            exportedAt: '2026-12-08T00:00:00.000Z',
            data,
          }),
        ],
      },
    });
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('liftSets');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('rejects a file that is not JSON', async () => {
    await onboard();
    renderApp('/settings/data');
    const input = await screen.findByLabelText('Backup file');
    fireEvent.change(input, {
      target: { files: [new File(['not json'], 'x.json', { type: 'application/json' })] },
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('not valid JSON');
  });

  it('previews a Kick Range file and merges it without touching the lift log', async () => {
    await onboard();
    await seedLift();
    renderApp('/settings/data');
    const input = await screen.findByLabelText('Backup file');
    fireEvent.change(input, { target: { files: [jsonFile(fixture)] } });

    const sheet = await screen.findByRole('dialog', { name: 'Import this backup?' });
    expect(sheet).toHaveTextContent('Kick Range 1.2');
    expect(sheet).toHaveTextContent('7 stretch routines');
    expect(sheet).toHaveTextContent('1 custom stretches');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Merge' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Imported');
    expect(await db.stretchRoutines.count()).toBe(7);
    expect(await db.liftSessions.count()).toBe(1);
  });

  it('cancels an import without writing', async () => {
    await onboard();
    renderApp('/settings/data');
    const input = await screen.findByLabelText('Backup file');
    fireEvent.change(input, { target: { files: [jsonFile(fixture)] } });
    const sheet = await screen.findByRole('dialog');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await db.stretchRoutines.count()).toBe(0);
  });

  it('closes a sheet with Escape', async () => {
    await onboard();
    renderApp('/settings/data');
    fireEvent.click(await screen.findByRole('button', { name: 'Reset app' }));
    await screen.findByRole('dialog');
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('saves the backup reminder choice', async () => {
    await onboard();
    renderApp('/settings/data');
    fireEvent.click(await screen.findByRole('radio', { name: 'Off' }));
    await waitFor(async () => expect((await getSettings()).backupReminderDays).toBe(0));
    await saveSettings({ backupReminderDays: 14 });
  });
});
