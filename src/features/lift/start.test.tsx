import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../../App';
import { db } from '../../data/db';
import { finishSession, getActiveSession, getSessionSets } from '../../data/lift';
import { saveSettings, setMeta } from '../../data/repos';
import { todayISO } from '../../domain/dates';
import { exerciseStateSchema } from '../../data/schemas';
import { DEFAULT_PROGRAM } from '../../config/program';
import { STRENGTH_EXERCISES } from '../../data/seed';
import { groupOf } from '../../domain/strength/swap';
import { beginSession, completeSession, onboard } from '../../test/liftHelpers';

function renderAt(path = '/lift') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const radio = (name: string) => screen.getByRole('radio', { name });
const list = () => screen.getByRole('list', { name: 'Exercises for this session' });
const names = () =>
  within(list())
    .getAllByRole('listitem')
    .map((li) => li.querySelector('span')?.textContent);

async function seedState(id: string, over: Record<string, unknown> = {}) {
  await db.exerciseState.put(
    exerciseStateSchema.parse({
      exerciseId: id,
      unit: 'lb',
      load: 100,
      loadKg: 45.36,
      progress: 0,
      stallCount: 0,
      notes: '',
      phase: 1,
      ...over,
    }),
  );
}

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  await onboard();
});

describe('the start screen', () => {
  it('proposes 4 push exercises at the gym on a fresh install, asking for starting loads', async () => {
    renderAt();
    expect(await screen.findByRole('heading', { name: 'Lift' })).toBeInTheDocument();
    expect(screen.getByText('Next in your rotation: Push.')).toBeInTheDocument();
    expect(radio('Gym')).toHaveAttribute('aria-checked', 'true');
    expect(radio('Push (next)')).toHaveAttribute('aria-checked', 'true');
    await waitFor(() => expect(names()).toHaveLength(4));
    expect(names()).toEqual([
      'Chest press',
      'Overhead shoulder press',
      'Triceps pushdown',
      'Overhead triceps extension',
    ]);
    const first = within(list()).getAllByRole('listitem')[0];
    expect(first).toHaveTextContent('5 x 10. Pick a starting load.');
    expect(first).toHaveTextContent('Rest 90 s');
    expect(button('Start session')).toBeEnabled();
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument();
  });

  it('proposes 3 exercises when the program says 3', async () => {
    await saveSettings({ program: { ...DEFAULT_PROGRAM, exercisesPerSession: 3 } });
    renderAt();
    await waitFor(() => expect(names()).toHaveLength(3));
  });

  it('shows what the next session asks for, from the saved state', async () => {
    await setMeta({ liftStartDate: '2026-01-05' });
    await seedState('chest_press', { load: 135, loadKg: 61.23, lastWorkingLoad: 130 });
    renderAt();
    await waitFor(() => expect(names()).toContain('Chest press'));
    const row = within(list()).getAllByRole('listitem')[0];
    // Today is long after the start date, so the program is in phase 3: 5 x 5, with a jump from 130.
    expect(row).toHaveTextContent(/5 x 5 at 145 lb/);
  });

  it('shows the failure week, the warm-up sets and the longer rest in phase 3', async () => {
    await setMeta({ liftStartDate: '2026-01-05' });
    await seedState('squat', {
      load: 225,
      loadKg: 102.06,
      phase: 3,
      lastWorkingLoad: 220,
    });
    renderAt();
    fireEvent.click(await screen.findByRole('radio', { name: 'Legs' }));
    await waitFor(() => expect(names()[0]).toBe('Squat'));
    const row = within(list()).getAllByRole('listitem')[0];
    expect(row).toHaveTextContent('5 x 5 at 225 lb');
    expect(row).toHaveTextContent('4 warm-up sets first');
    expect(row).toHaveTextContent('Rest 180 s');
  });

  it('preselects the place of the last finished session', async () => {
    const s = await beginSession({ ids: ['rr_pushup'], location: 'home' });
    await finishSession(s.id);
    renderAt();
    expect(await screen.findByRole('radio', { name: 'Home' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(radio('Gym')).toHaveAttribute('aria-checked', 'false');
  });

  it('suggests the next focus in the rotation and lets the user pick another', async () => {
    const s = await beginSession({ ids: ['chest_press'] });
    await finishSession(s.id);
    renderAt();
    expect(await screen.findByText('Next in your rotation: Legs.')).toBeInTheDocument();
    expect(radio('Legs (next)')).toHaveAttribute('aria-checked', 'true');

    fireEvent.click(radio('Pull'));
    await waitFor(() => expect(radio('Pull')).toHaveAttribute('aria-checked', 'true'));
    // The suggestion stays where it was.
    expect(screen.getByText('Next in your rotation: Legs.')).toBeInTheDocument();
    expect(names()).toContain('Row (lat bias)');
    expect(names()).not.toContain('Chest press');
  });

  it('changes the list when the place changes', async () => {
    renderAt();
    await waitFor(() => expect(names()).toContain('Chest press'));
    fireEvent.click(radio('Home'));
    await waitFor(() => expect(names()).not.toContain('Chest press'));
    // With no equipment at home, only bodyweight exercises are offered.
    expect(names()).toContain('Push-up progression');
  });

  it('follows the home equipment profile', async () => {
    await Promise.all(db.tables.map((t) => t.clear()));
    await onboard({
      equipment: {
        keys: ['dumbbell', 'bench'],
        unit: 'lb',
        dumbbellMax: 50,
        dumbbellStep: 5,
      },
    });
    renderAt();
    fireEvent.click(await screen.findByRole('radio', { name: 'Home' }));
    await waitFor(() => expect(names()).toContain('Dumbbell bench press'));
    expect(names()[0]).toBe('Dumbbell bench press');
  });
});

describe('changing the list', () => {
  it('moves exercises up and down, and disables the ends', async () => {
    renderAt();
    await waitFor(() => expect(names()).toHaveLength(4));
    expect(button('Move Chest press up')).toBeDisabled();
    expect(button('Move Overhead triceps extension down')).toBeDisabled();
    fireEvent.click(button('Move Chest press down'));
    expect(names().slice(0, 2)).toEqual(['Overhead shoulder press', 'Chest press']);
    fireEvent.click(button('Move Triceps pushdown up'));
    expect(names().slice(0, 3)).toEqual([
      'Overhead shoulder press',
      'Triceps pushdown',
      'Chest press',
    ]);
  });

  it('removes an exercise', async () => {
    renderAt();
    await waitFor(() => expect(names()).toHaveLength(4));
    fireEvent.click(button('Remove Triceps pushdown'));
    expect(names()).toEqual([
      'Chest press',
      'Overhead shoulder press',
      'Overhead triceps extension',
    ]);
  });

  it('filters the add list with the search box and clears it when closed', async () => {
    renderAt();
    await waitFor(() => expect(names()).toHaveLength(4));
    fireEvent.click(button('Add an exercise'));
    let dialog = await screen.findByRole('dialog', { name: 'Add an exercise' });
    const total = within(dialog).getAllByRole('button', { name: /Compound|Isolation/ }).length;
    fireEvent.change(within(dialog).getByRole('searchbox', { name: 'Search exercises' }), {
      target: { value: 'DIPS' },
    });
    expect(within(dialog).getByRole('button', { name: /^Dips/ })).toBeInTheDocument();
    expect(within(dialog).getAllByRole('button', { name: /Compound|Isolation/ }).length).toBeLessThan(total);
    fireEvent.change(within(dialog).getByRole('searchbox', { name: 'Search exercises' }), {
      target: { value: 'zzzz' },
    });
    expect(within(dialog).getByText('No exercises match.')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    fireEvent.click(button('Add an exercise'));
    dialog = await screen.findByRole('dialog', { name: 'Add an exercise' });
    expect(within(dialog).getByRole('searchbox', { name: 'Search exercises' })).toHaveValue('');
  });

  it('adds an exercise from a list that leaves out the ones already chosen', async () => {
    renderAt();
    await waitFor(() => expect(names()).toHaveLength(4));
    fireEvent.click(button('Add an exercise'));
    const dialog = await screen.findByRole('dialog', { name: 'Add an exercise' });
    expect(
      within(dialog).queryByRole('button', { name: /^Chest press/ }),
    ).not.toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: /^Dips/ }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(names()).toEqual([
      'Chest press',
      'Overhead shoulder press',
      'Triceps pushdown',
      'Overhead triceps extension',
      'Dips',
    ]);
  });

  it('swaps for a similar exercise, listing at most three of the same muscle', async () => {
    renderAt();
    await waitFor(() => expect(names()).toHaveLength(4));
    fireEvent.click(button('Swap Overhead shoulder press'));
    const dialog = await screen.findByRole('dialog', { name: 'Swap exercise' });
    const similar = within(
      within(dialog).getByRole('list', { name: 'Similar exercises' }),
    ).getAllByRole('button');
    expect(similar.length).toBeGreaterThan(0);
    expect(similar.length).toBeLessThanOrEqual(3);
    expect(within(dialog).getAllByText('Also shoulders').length).toBe(similar.length);
    // The list does not show every exercise, only a few.

    const name = similar[0].querySelector('span')!.textContent!;
    fireEvent.click(similar[0]);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(names()[1]).toBe(name);
  });

  it('offers other triceps exercises when swapping a triceps one', async () => {
    renderAt();
    await waitFor(() => expect(names()).toHaveLength(4));
    fireEvent.click(button('Swap Triceps pushdown'));
    const dialog = await screen.findByRole('dialog', { name: 'Swap exercise' });
    const similar = within(
      within(dialog).getByRole('list', { name: 'Similar exercises' }),
    ).getAllByRole('button');
    expect(similar.length).toBe(3);
    expect(within(dialog).getAllByText('Also triceps')).toHaveLength(3);
    // The other triceps exercise already in the list is not offered.
    expect(
      within(dialog).queryByRole('button', { name: /^Overhead triceps extension/ }),
    ).toBeNull();
  });

  it('says so when no similar exercise fits, and still offers other muscles', async () => {
    const hidden = STRENGTH_EXERCISES.filter(
      (e) =>
        groupOf({ muscles: e.primaryMuscles }) === 'triceps' &&
        !['triceps_pushdown', 'overhead_triceps'].includes(e.id),
    ).map((e) => e.id);
    await saveSettings({ hiddenExercises: hidden });
    renderAt();
    await waitFor(() => expect(names()).toHaveLength(4));
    fireEvent.click(button('Swap Triceps pushdown'));
    const dialog = await screen.findByRole('dialog', { name: 'Swap exercise' });
    expect(
      within(dialog).getByText('No similar exercise fits this place.'),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', { name: 'Work a different muscle' }),
    ).toBeInTheDocument();
  });
  it('swaps a triceps slot for a shoulder exercise through Work a different muscle', async () => {
    renderAt();
    await waitFor(() => expect(names()).toHaveLength(4));
    fireEvent.click(button('Swap Triceps pushdown'));
    const dialog = await screen.findByRole('dialog', { name: 'Swap exercise' });
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Work a different muscle' }),
    );
    const groups = within(within(dialog).getByRole('list', { name: 'Muscles' }))
      .getAllByRole('button')
      .map((b) => b.textContent);
    expect(groups).toEqual(expect.arrayContaining(['Chest', 'Shoulders', 'Quads']));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Shoulders' }));
    const shown = within(
      within(dialog).getByRole('list', { name: 'Exercises' }),
    ).getAllByRole('button');
    expect(shown.length).toBeLessThanOrEqual(4);
    const picked = shown[0].querySelector('span')!.textContent!;
    fireEvent.click(shown[0]);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(names()).toEqual([
      'Chest press',
      'Overhead shoulder press',
      picked,
      'Overhead triceps extension',
    ]);
  });

  it('shows more exercises of a muscle on request, and goes back', async () => {
    renderAt();
    await waitFor(() => expect(names()).toHaveLength(4));
    fireEvent.click(button('Swap Triceps pushdown'));
    const dialog = await screen.findByRole('dialog', { name: 'Swap exercise' });
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Work a different muscle' }),
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'Quads' }));
    const count = () =>
      within(within(dialog).getByRole('list', { name: 'Exercises' })).getAllByRole(
        'button',
      ).length;
    expect(count()).toBe(4);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Show more' }));
    expect(count()).toBeGreaterThan(4);
    expect(within(dialog).queryByRole('button', { name: 'Show more' })).toBeNull();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Back' }));
    expect(within(dialog).getByRole('list', { name: 'Muscles' })).toBeInTheDocument();
  });

  it('closes the sheet with Cancel and changes nothing', async () => {
    renderAt();
    await waitFor(() => expect(names()).toHaveLength(4));
    fireEvent.click(button('Add an exercise'));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(names()).toHaveLength(4);
  });

  it('goes back to the proposal for another focus', async () => {
    renderAt();
    await waitFor(() => expect(names()).toHaveLength(4));
    fireEvent.click(button('Remove Chest press'));
    expect(names()).toHaveLength(3);
    fireEvent.click(radio('Legs'));
    await waitFor(() => expect(names()).toHaveLength(4));
    expect(names()[0]).toBe('Squat');
  });
});

describe('starting', () => {
  it('stores the session with the list as it stands, and the place and focus', async () => {
    renderAt();
    await waitFor(() => expect(names()).toHaveLength(4));
    fireEvent.click(button('Remove Overhead triceps extension'));
    fireEvent.click(button('Start session'));
    await waitFor(async () => expect(await getActiveSession()).toBeDefined());
    const session = (await getActiveSession())!;
    expect(session).toMatchObject({ focus: 'push', location: 'gym', status: 'active' });
    expect(session.exercises.map((e) => e.exerciseId)).toEqual([
      'chest_press',
      'overhead_press',
      'triceps_pushdown',
    ]);
    expect((await getSessionSets(session.id)).length).toBe(15);
  });

  it('starts a home session in the place chosen', async () => {
    renderAt();
    fireEvent.click(await screen.findByRole('radio', { name: 'Home' }));
    await waitFor(() => expect(names()).toContain('Push-up progression'));
    fireEvent.click(button('Start session'));
    await waitFor(async () => expect(await getActiveSession()).toBeDefined());
    expect((await getActiveSession())!.location).toBe('home');
  });

  it('cannot start with an empty list', async () => {
    renderAt();
    await waitFor(() => expect(names()).toHaveLength(4));
    for (const name of [...names()]) fireEvent.click(button(`Remove ${name}`));
    expect(button('Start session')).toBeDisabled();
  });
});

describe('a session in progress', () => {
  it('offers to resume, and will not start another', async () => {
    const s = await beginSession({ ids: ['chest_press'] });
    renderAt();
    expect(await screen.findByText('Session in progress')).toBeInTheDocument();
    expect(button('Resume session')).toBeInTheDocument();
    expect(button('Start session')).toBeDisabled();
    expect(
      screen.getByText('Finish or discard the session in progress first.'),
    ).toBeInTheDocument();
    expect(s.id).toBeTruthy();
  });

  it('discards after a confirm, and then a new session can start', async () => {
    const s = await beginSession({ ids: ['chest_press'] });
    renderAt();
    fireEvent.click(await screen.findByRole('button', { name: 'Discard session' }));
    const dialog = await screen.findByRole('dialog', { name: 'Discard this session?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Keep it' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await db.liftSessions.get(s.id)).toBeDefined();

    fireEvent.click(button('Discard session'));
    const again = await screen.findByRole('dialog', { name: 'Discard this session?' });
    fireEvent.click(within(again).getByRole('button', { name: 'Discard session' }));
    await waitFor(() =>
      expect(screen.queryByText('Session in progress')).not.toBeInTheDocument(),
    );
    expect(await db.liftSessions.get(s.id)).toBeUndefined();
    expect(await db.liftSets.count()).toBe(0);
    expect(button('Start session')).toBeEnabled();
  });
});

describe('the next session shows the rating', () => {
  it('asks for 2 more increments after Easy and the same load after Hard', async () => {
    for (const [effort, expected] of [
      ['easy', '110 lb'],
      ['hard', '100 lb'],
    ] as const) {
      await Promise.all(db.tables.map((t) => t.clear()));
      await onboard();
      const s = await beginSession({ ids: ['chest_press'] });
      const { setExerciseLoad } = await import('../../data/lift');
      await setExerciseLoad(s.id, 'chest_press', 100);
      await completeSession(s.id, { chest_press: effort });
      // The screen uses the real date, so put the start of the program in this week.
      await setMeta({ liftStartDate: todayISO() });
      const view = renderAt();
      // After a Push session the rotation suggests Legs. Pick Push, and add the chest press,
      // which was just done and so is not proposed.
      fireEvent.click(await screen.findByRole('radio', { name: 'Push' }));
      await waitFor(() => expect(names()).toHaveLength(4));
      expect(names()).not.toContain('Chest press');
      fireEvent.click(button('Add an exercise'));
      const dialog = await screen.findByRole('dialog', { name: 'Add an exercise' });
      fireEvent.click(within(dialog).getByRole('button', { name: /^Chest press/ }));
      await waitFor(() => expect(names()).toContain('Chest press'));
      const row = within(list())
        .getAllByRole('listitem')
        .find((li) => li.textContent?.includes('Chest press'))!;
      expect(row, effort).toHaveTextContent(`5 x 10 at ${expected}`);
      view.unmount();
    }
  });
});

describe('muscle chips and the core finisher (Phase 13)', () => {
  const groupsGroup = () => screen.getByRole('group', { name: 'Push muscles' });
  const mainGroups = () =>
    within(list())
      .getAllByRole('listitem')
      .map((li) => {
        const id = STRENGTH_EXERCISES.find(
          (e) => e.name === li.querySelector('span')?.textContent,
        );
        return id ? groupOf({ muscles: id.primaryMuscles }) : undefined;
      });

  it('shows the push muscles as chips, all on by default', async () => {
    renderAt();
    await waitFor(() => expect(names()).toHaveLength(4));
    const chips = within(groupsGroup()).getAllByRole('button');
    expect(chips.map((c) => c.textContent)).toEqual([
      'Chest',
      'Shoulders',
      'Triceps',
      'Traps',
    ]);
    for (const c of chips) expect(c).toHaveAttribute('aria-pressed', 'true');
    // Each card names the muscles it works.
    expect(within(list()).getAllByRole('listitem')[0]).toHaveTextContent('Chest');
  });

  it('drops chest exercises when Chest is turned off', async () => {
    renderAt();
    await waitFor(() => expect(names()).toHaveLength(4));
    fireEvent.click(within(groupsGroup()).getByRole('button', { name: 'Chest' }));
    await waitFor(() => expect(mainGroups()).not.toContain('chest'));
    expect(names()).toHaveLength(4);
  });

  it('builds an arms day by adding biceps from another day', async () => {
    renderAt();
    await waitFor(() => expect(names()).toHaveLength(4));
    for (const g of ['Chest', 'Shoulders', 'Traps'])
      fireEvent.click(within(groupsGroup()).getByRole('button', { name: g }));
    fireEvent.click(button('Add muscles from other days'));
    const pull = screen.getByRole('group', { name: 'Add pull muscles' });
    fireEvent.click(within(pull).getByRole('button', { name: 'Biceps' }));
    await waitFor(() =>
      expect(new Set(mainGroups())).toEqual(new Set(['triceps', 'biceps'])),
    );
  });

  it('adds two core moves with the finisher switch', async () => {
    renderAt();
    await waitFor(() => expect(names()).toHaveLength(4));
    fireEvent.click(screen.getByRole('switch', { name: 'Add a core finisher' }));
    await waitFor(() => expect(names()).toHaveLength(6));
    const core = mainGroups().slice(4);
    for (const g of core) expect(['abs', 'obliques', 'lower_back']).toContain(g);
  });

  it('offers core as a focus of its own', async () => {
    renderAt();
    await waitFor(() => expect(names()).toHaveLength(4));
    fireEvent.click(radio('Core'));
    await waitFor(() =>
      for4(mainGroups(), (g) => expect(['abs', 'obliques', 'lower_back']).toContain(g)),
    );
    expect(screen.queryByRole('switch', { name: 'Add a core finisher' })).toBeNull();
  });
});

function for4<T>(list: T[], f: (x: T) => void) {
  expect(list.length).toBeGreaterThan(0);
  list.forEach(f);
}
