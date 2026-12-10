import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../../App';
import { db } from '../../data/db';
import { completeOnboarding } from '../../data/onboarding';
import { updateProfile } from '../../data/repos';
import { defaultDraft } from '../../domain/onboarding';

function renderApp(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

const goalsOf = async () => (await db.profile.get('me'))?.goalTags ?? [];

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  await completeOnboarding(defaultDraft());
});

describe('goals in Settings', () => {
  it('offers preset goals in two groups', async () => {
    renderApp('/settings/goals');
    const flex = await screen.findByRole('group', { name: 'Flexibility goals' });
    const strength = screen.getByRole('group', { name: 'Strength goals' });
    expect(within(flex).getAllByRole('button').length).toBeGreaterThan(4);
    expect(within(strength).getAllByRole('button').length).toBeGreaterThan(2);
  });

  it('saves a preset goal', async () => {
    renderApp('/settings/goals');
    const flex = await screen.findByRole('group', { name: 'Flexibility goals' });
    fireEvent.click(within(flex).getByRole('button', { name: 'Hips' }));
    await waitFor(async () => expect(await goalsOf()).toEqual(['Hips']));
  });

  it('adds a goal in your own words, shows it, and removes it', async () => {
    renderApp('/settings/goals');
    const input = await screen.findByLabelText('Add your own goal');
    fireEvent.change(input, { target: { value: '  Touch   my toes ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add goal' }));
    await waitFor(async () => expect(await goalsOf()).toEqual(['Touch my toes']));

    const own = await screen.findByRole('group', { name: 'Your own goals' });
    fireEvent.click(within(own).getByRole('button', { name: 'Touch my toes' }));
    await waitFor(async () => expect(await goalsOf()).toEqual([]));
  });

  it('says why a goal was not added', async () => {
    await updateProfile({ goalTags: ['Splits'] });
    renderApp('/settings/goals');
    const input = await screen.findByLabelText('Add your own goal');
    fireEvent.click(screen.getByRole('button', { name: 'Add goal' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Type a goal first.');
    fireEvent.change(input, { target: { value: 'splits' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add goal' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('already in your list');
    expect(await goalsOf()).toEqual(['Splits']);
  });

  it('shows the box for your own goals once when both tracks are on', async () => {
    renderApp('/settings/goals');
    await screen.findByLabelText('Add your own goal');
    expect(screen.getAllByLabelText('Add your own goal')).toHaveLength(1);
  });

  it('puts the box in the lift section when stretch is off', async () => {
    await updateProfile({ tracks: { lift: true, stretch: false } });
    renderApp('/settings/goals');
    await screen.findByRole('group', { name: 'Strength goals' });
    expect(await screen.findByLabelText('Add your own goal')).toBeInTheDocument();
    expect(
      screen.queryByRole('group', { name: 'Flexibility goals' }),
    ).not.toBeInTheDocument();
  });
});

describe('goals on Today', () => {
  it('lists the goals', async () => {
    await updateProfile({ goalTags: ['Splits', 'Touch my toes'] });
    renderApp('/today');
    expect(await screen.findByText('Goals: Splits, Touch my toes')).toBeInTheDocument();
  });

  it('shows no goals line when there are none', async () => {
    renderApp('/today');
    await screen.findByRole('heading', { name: 'Today' });
    expect(screen.queryByText(/^Goals:/)).not.toBeInTheDocument();
  });
});

describe('goals under quick taps', () => {
  it('keeps both goals when two presets are tapped back to back', async () => {
    renderApp('/settings/goals');
    const flex = await screen.findByRole('group', { name: 'Flexibility goals' });
    fireEvent.click(within(flex).getByRole('button', { name: 'Hips' }));
    fireEvent.click(within(flex).getByRole('button', { name: 'Recovery' }));
    await waitFor(async () =>
      expect((await goalsOf()).sort()).toEqual(['Hips', 'Recovery']),
    );
  });

  it('keeps a tapped preset when a goal of your own is added right after', async () => {
    renderApp('/settings/goals');
    const flex = await screen.findByRole('group', { name: 'Flexibility goals' });
    fireEvent.click(within(flex).getByRole('button', { name: 'Hips' }));
    fireEvent.change(screen.getByLabelText('Add your own goal'), {
      target: { value: 'Touch my toes' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add goal' }));
    await waitFor(async () =>
      expect((await goalsOf()).sort()).toEqual(['Hips', 'Touch my toes']),
    );
  });

  it('rejects a goal that is too long and says so', async () => {
    renderApp('/settings/goals');
    fireEvent.change(await screen.findByLabelText('Add your own goal'), {
      target: { value: 'x'.repeat(31) },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add goal' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('30 characters or fewer');
    expect(await goalsOf()).toEqual([]);
  });
});
