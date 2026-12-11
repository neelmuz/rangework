import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../../App';
import { db } from '../../data/db';
import { setInjured } from '../../data/injury';
import { completeOnboarding } from '../../data/onboarding';
import { STRENGTH_EXERCISES } from '../../data/seed';
import { addDays, todayISO } from '../../domain/dates';
import { defaultDraft } from '../../domain/onboarding';

function renderApp(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  await completeOnboarding(defaultDraft());
});

describe('injury flags', () => {
  it('flags an exercise from Settings, with a review date four weeks out', async () => {
    const first = STRENGTH_EXERCISES[0];
    renderApp('/settings/exercises');
    const box = await screen.findByRole('checkbox', { name: `Injury: can’t do this (${first.name})` });
    expect(box).not.toBeChecked();
    fireEvent.click(box);
    await waitFor(async () => expect(await db.injuries.get(`lift:${first.id}`)).toBeDefined());
    const row = await db.injuries.get(`lift:${first.id}`);
    expect(row?.reviewOn).toBe(addDays(todayISO(), 28));
    await waitFor(() => expect(box).toBeChecked());
    fireEvent.click(box);
    await waitFor(async () => expect(await db.injuries.count()).toBe(0));
  });

  it('flags a stretch from the library', async () => {
    renderApp('/stretch/library');
    fireEvent.click(await screen.findByRole('button', { name: /Supine hamstring/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Supine hamstring' });
    fireEvent.click(within(dialog).getByRole('checkbox', { name: /Injury: can’t do this/ }));
    await waitFor(async () => expect(await db.injuries.get('stretch:ham')).toBeDefined());
  });

  it('lists flags in Settings, sets a review date and clears one', async () => {
    await setInjured('lift', STRENGTH_EXERCISES[0].id, true);
    await setInjured('stretch', 'ham', true);
    renderApp('/settings/injuries');
    const list = await screen.findByRole('list', { name: 'Flagged items' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);

    fireEvent.change(screen.getByLabelText('Review on, Supine hamstring'), {
      target: { value: '2027-01-15' },
    });
    await waitFor(async () => expect((await db.injuries.get('stretch:ham'))?.reviewOn).toBe('2027-01-15'));

    fireEvent.click(screen.getByRole('button', { name: 'Clear Supine hamstring' }));
    await waitFor(async () => expect(await db.injuries.get('stretch:ham')).toBeUndefined());
    expect(within(list).getAllByRole('listitem')).toHaveLength(1);
  });

  it('clears the review date when the field is emptied, and never prompts without one', async () => {
    await setInjured('stretch', 'ham', true);
    renderApp('/settings/injuries');
    fireEvent.change(await screen.findByLabelText('Review on, Supine hamstring'), { target: { value: '' } });
    await waitFor(async () => expect((await db.injuries.get('stretch:ham'))?.reviewOn).toBeUndefined());
    expect(await db.injuries.get('stretch:ham')).toBeDefined();
  });

  it('shows a custom exercise by name', async () => {
    await db.strengthExercises.put({
      id: 'custom-sled-abcd', name: 'Sled drag', focus: 'legs', primaryMuscles: ['quads'], equipment: ['bodyweight'],
      kind: 'compound', incrementClass: 'upper', location: 'both', failureSetMode: 'technical', scheme: 'reps',
      cues: [], homeAlternatives: [], custom: true,
    });
    await setInjured('lift', 'custom-sled-abcd', true);
    renderApp('/settings/injuries');
    expect(await screen.findByText('Sled drag')).toBeInTheDocument();
  });

  it('says so when nothing is flagged', async () => {
    renderApp('/settings/injuries');
    expect(await screen.findByText('Nothing is flagged.')).toBeInTheDocument();
  });
});

describe('plans use the flags', () => {
  it('swaps a flagged lift out of the proposal', async () => {
    renderApp('/lift');
    const list = await screen.findByRole('list', { name: 'Exercises for this session' });
    const firstName = within(list).getAllByRole('listitem')[0].querySelector('strong, span')?.textContent ?? '';
    expect(firstName).not.toBe('');
    const first = STRENGTH_EXERCISES.find((e) => e.name === firstName);
    expect(first).toBeDefined();
    await setInjured('lift', first!.id, true);
    await waitFor(() => {
      const names = within(screen.getByRole('list', { name: 'Exercises for this session' }))
        .getAllByRole('listitem')
        .map((li) => li.textContent ?? '');
      expect(names.some((t) => t.startsWith(firstName) && !t.includes('Flagged'))).toBe(false);
    });
  });

  it('keeps a flagged stretch out of the routine', async () => {
    renderApp('/stretch');
    await screen.findByRole('heading', { name: 'Front of hips & quads' });
    const names = () =>
      within(screen.getByRole('list', { name: 'Routine' }))
        .getAllByRole('listitem')
        .map((li) => li.textContent ?? '');
    expect(names().some((t) => t.startsWith('Half-kneeling hip flexor'))).toBe(true);
    await setInjured('stretch', 'lunge', true);
    await waitFor(() => expect(names().some((t) => t.startsWith('Half-kneeling hip flexor'))).toBe(false));
  });
});

describe('a running session', () => {
  it('shows the injury note on a flagged lift', async () => {
    renderApp('/lift');
    await screen.findByRole('list', { name: 'Exercises for this session' });
    fireEvent.click(screen.getByRole('button', { name: 'Start session' }));
    const first = (await screen.findAllByRole('region'))[0];
    const name = first.getAttribute('aria-label') ?? '';
    const lift = STRENGTH_EXERCISES.find((e) => e.name === name);
    expect(lift).toBeDefined();
    expect(within(first).queryByText(/Flagged\. Use about half/)).not.toBeInTheDocument();
    await setInjured('lift', lift!.id, true);
    expect(await within(first).findByText(/Flagged\. Use about half/)).toBeInTheDocument();
  });
});

describe('Today check-in', () => {
  it('asks about a flag whose review date has come, then moves or clears it', async () => {
    await setInjured('stretch', 'ham', true, addDays(todayISO(), -30));
    await db.injuries.update('stretch:ham', { reviewOn: addDays(todayISO(), -1) });
    renderApp('/');
    expect(await screen.findByText('Check-in: how is Supine hamstring?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Still sore' }));
    await waitFor(async () =>
      expect((await db.injuries.get('stretch:ham'))?.reviewOn).toBe(addDays(todayISO(), 14)),
    );
    expect(screen.queryByText(/Check-in: how is/)).not.toBeInTheDocument();

    await db.injuries.update('stretch:ham', { reviewOn: addDays(todayISO(), -1) });
    fireEvent.click(await screen.findByRole('button', { name: 'Clear flag' }));
    await waitFor(async () => expect(await db.injuries.count()).toBe(0));
  });

  it('shows a flag whose review date is today, and counts how many are due', async () => {
    await setInjured('stretch', 'ham', true);
    await setInjured('stretch', 'lunge', true);
    await db.injuries.update('stretch:ham', { reviewOn: todayISO() });
    await db.injuries.update('stretch:lunge', { reviewOn: addDays(todayISO(), -3) });
    renderApp('/');
    expect(await screen.findByText('Check-in: how is Half-kneeling hip flexor?')).toBeInTheDocument();
    expect(screen.getByText('2 are due.')).toBeInTheDocument();
  });

  it('shows nothing before the review date', async () => {
    await setInjured('stretch', 'ham', true);
    renderApp('/');
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByText(/Check-in: how is/)).not.toBeInTheDocument();
  });
});
