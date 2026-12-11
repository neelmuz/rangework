import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../../App';
import { db } from '../../data/db';
import { completeOnboarding } from '../../data/onboarding';
import { getProfile, setMeta, updateProfile } from '../../data/repos';
import { replanWeek } from '../../data/weekPlan';
import { defaultDraft, draftToRows } from '../../domain/onboarding';

function renderApp(path = '/today') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  Object.defineProperty(navigator, 'storage', {
    configurable: true,
    value: { persist: async () => true, persisted: async () => true },
  });
});

afterEach(() => {
  Reflect.deleteProperty(navigator, 'storage');
});

const tabNames = () =>
  within(screen.getByRole('navigation', { name: 'Main' }))
    .getAllByRole('link')
    .map((a) => a.textContent);

describe('draftToRows', () => {
  it('records which tracks were set up', () => {
    const draft = { ...defaultDraft(), tracks: { lift: false, stretch: true } };
    const { profile } = draftToRows(draft, '2026-02-02', '2026-02-02T10:00:00Z');
    expect(profile.tracks).toEqual({ lift: false, stretch: true });
    expect(profile.setup).toEqual({ lift: false, stretch: true });
  });

  it('keeps one track on when both are off', () => {
    const draft = { ...defaultDraft(), tracks: { lift: false, stretch: false } };
    const { profile } = draftToRows(draft, '2026-02-02', '2026-02-02T10:00:00Z');
    expect(profile.tracks).toEqual({ lift: true, stretch: true });
  });
});

describe('onboarding with a track off', () => {
  it('drops that track steps and hides its tab', async () => {
    renderApp();
    await screen.findByText('Step 1 of 8');
    fireEvent.click(screen.getByRole('switch', { name: 'Lifting' }));
    await screen.findByText('Step 1 of 5');
    for (let step = 1; step <= 4; step++) {
      fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
      await screen.findByText(`Step ${step + 1} of 5`);
    }
    // The last of the five is the backup step. No lift step was shown on the way.
    expect(
      screen.getByRole('heading', { name: 'Backup and install' }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Finish' }));
    await screen.findByRole('navigation', { name: 'Main' });
    await waitFor(() =>
      expect(tabNames()).toEqual(['Today', 'Stretch', 'Progress', 'Settings']),
    );
    const profile = await db.profile.get('me');
    expect(profile?.tracks).toEqual({ lift: false, stretch: true });
    expect(profile?.setup).toEqual({ lift: false, stretch: true });
  });

  it('does not let both tracks be turned off', async () => {
    renderApp();
    await screen.findByText('Step 1 of 8');
    fireEvent.click(screen.getByRole('switch', { name: 'Lifting' }));
    fireEvent.click(screen.getByRole('switch', { name: 'Flexibility' }));
    expect(screen.getByRole('switch', { name: 'Flexibility' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });
});

describe('a track that is off', () => {
  beforeEach(async () => {
    await completeOnboarding(defaultDraft());
    await updateProfile({ tracks: { lift: false, stretch: true } });
  });

  it('has no tab, no Today card and no dots, and its route goes to Today', async () => {
    renderApp('/lift');
    await screen.findByRole('heading', { name: 'Today' });
    await waitFor(() =>
      expect(tabNames()).toEqual(['Today', 'Stretch', 'Progress', 'Settings']),
    );
    expect(screen.queryByRole('heading', { name: 'Lift' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Stretch' })).toBeInTheDocument();
    // Wait for the stretch label first, so the lift label has had time to show if it were going to.
    expect(await screen.findByText('Stretch sessions this week')).toBeInTheDocument();
    expect(screen.queryByText('Lift sessions this week')).not.toBeInTheDocument();
    // The legend names both shapes only when both tracks are on.
    expect(screen.queryByText(/Orange square is lift/)).not.toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /lift/i })).not.toBeInTheDocument();
  });

  it('has no Strength section in Progress', async () => {
    renderApp('/progress');
    await screen.findByRole('heading', { name: 'Progress' });
    const group = screen.getByRole('radiogroup', { name: 'Progress section' });
    await waitFor(() =>
      expect(
        within(group)
          .getAllByRole('radio')
          .map((r) => r.textContent),
      ).toEqual(['Consistency', 'Flexibility', 'Log']),
    );
  });

  it('is not planned', async () => {
    const row = await replanWeek('2026-02-04');
    expect(row.days.filter((d) => d.track === 'lift')).toEqual([]);
    expect(row.days.filter((d) => d.track === 'stretch').length).toBeGreaterThan(0);
  });
});

describe('track colors and shapes', () => {
  it('names the shapes and labels each week target when both tracks are on', async () => {
    await completeOnboarding(defaultDraft());
    renderApp('/today');
    expect(await screen.findByText(/Orange square is lift/)).toBeInTheDocument();
    expect(await screen.findByText('Lift sessions this week')).toBeInTheDocument();
    expect(await screen.findByText('Stretch sessions this week')).toBeInTheDocument();
  });
});

describe('Settings > Tracks', () => {
  beforeEach(async () => {
    await completeOnboarding(defaultDraft());
  });

  it('turns a track off and back on, and blocks the last one', async () => {
    renderApp('/settings/tracks');
    const lifting = await screen.findByRole('switch', { name: 'Lifting' });
    fireEvent.click(lifting);
    await waitFor(async () =>
      expect((await db.profile.get('me'))?.tracks).toEqual({
        lift: false,
        stretch: true,
      }),
    );

    await waitFor(() =>
      expect(screen.getByRole('switch', { name: 'Lifting' })).toHaveAttribute(
        'aria-checked',
        'false',
      ),
    );
    fireEvent.click(screen.getByRole('switch', { name: 'Flexibility' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Keep at least one on.');
    expect((await db.profile.get('me'))?.tracks.stretch).toBe(true);

    fireEvent.click(screen.getByRole('switch', { name: 'Lifting' }));
    await waitFor(async () =>
      expect((await db.profile.get('me'))?.tracks).toEqual({ lift: true, stretch: true }),
    );
  });

  it('asks for setup when a skipped track is turned on, then marks it done', async () => {
    await updateProfile({
      tracks: { lift: false, stretch: true },
      setup: { lift: false, stretch: true },
    });
    renderApp('/settings/tracks');
    fireEvent.click(await screen.findByRole('switch', { name: 'Lifting' }));
    const finish = await screen.findByRole('button', { name: 'Finish lifting setup' });
    expect(screen.getByRole('heading', { name: 'Set up lifting' })).toBeInTheDocument();
    fireEvent.click(finish);
    await waitFor(async () =>
      expect((await db.profile.get('me'))?.setup.lift).toBe(true),
    );
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: 'Finish lifting setup' }),
      ).not.toBeInTheDocument(),
    );
  });
});

describe('review fixes', () => {
  beforeEach(async () => {
    await completeOnboarding(defaultDraft());
  });

  it('reads an old profile with no tracks or setup as both on', async () => {
    const row = { ...(await db.profile.get('me')) } as Record<string, unknown>;
    delete row.tracks;
    delete row.setup;
    await db.profile.put(row as never);
    expect((await getProfile()).tracks).toEqual({ lift: true, stretch: true });
    expect((await getProfile()).setup).toEqual({ lift: true, stretch: true });
  });

  it('shows the check-in banner with stretch on, and not with stretch off', async () => {
    await setMeta({ stretchStartDate: '2020-01-01' });
    const on = renderApp('/today');
    expect(await screen.findByText('A flexibility check-in is due.')).toBeInTheDocument();
    on.unmount();

    await updateProfile({ tracks: { lift: true, stretch: false } });
    renderApp('/today');
    await screen.findByRole('heading', { name: 'Today' });
    await waitFor(() => expect(tabNames()).not.toContain('Stretch'));
    expect(screen.queryByText('A flexibility check-in is due.')).not.toBeInTheDocument();
  });

  it('sends the check-in route back to Progress while stretch is off', async () => {
    await updateProfile({ tracks: { lift: true, stretch: false } });
    renderApp('/progress/check-in');
    expect(await screen.findByRole('heading', { name: 'Progress' })).toBeInTheDocument();
  });

  it('hides the lift program line and flexibility goals when lift or stretch is off', async () => {
    await updateProfile({ goalTags: ['Splits', 'Build muscle', 'Touch my toes'] });
    await updateProfile({ tracks: { lift: false, stretch: true } });
    renderApp('/today');
    expect(await screen.findByText('Goals: Splits, Touch my toes')).toBeInTheDocument();
    expect(screen.queryByText(/^Week \d/)).not.toBeInTheDocument();
  });

  it('waits on a deep link to a track screen until it knows the tracks', async () => {
    await updateProfile({ tracks: { lift: false, stretch: true } });
    renderApp('/lift');
    // It ends on Today and never draws the Lift start screen.
    expect(await screen.findByRole('heading', { name: 'Today' })).toBeInTheDocument();
    expect(screen.queryByText('Where are you training today?')).not.toBeInTheDocument();
  });
});
