import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import * as signals from '../stretch/signals';
import { App } from '../../App';
import { db } from '../../data/db';
import {
  getActiveSession,
  getSessionSets,
  swapSessionExercise,
  updateSet,
} from '../../data/lift';
import { saveSettings } from '../../data/repos';
import { beginSession, onboard } from '../../test/liftHelpers';

function renderAt(path = '/lift') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const list = () => screen.getByRole('list', { name: 'Exercises for this session' });
const names = () =>
  within(list())
    .getAllByRole('listitem')
    .map((li) => li.querySelector('span')?.textContent);

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  await onboard();
});

async function typeValue(region: HTMLElement, name: RegExp, value: string) {
  fireEvent.click(within(region).getByRole('button', { name }));
  const dialog = await screen.findByRole('dialog');
  fireEvent.change(within(dialog).getByRole('spinbutton'), { target: { value } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
}

describe('a full gym session', () => {
  it('logs offline, finishes, and changes the next prescription', async () => {
    renderAt();
    await waitFor(() => expect(names()).toHaveLength(4));
    fireEvent.click(button('Remove Overhead shoulder press'));
    fireEvent.click(button('Remove Overhead triceps extension'));
    fireEvent.click(button('Start session'));

    const chest = await screen.findByRole('region', { name: 'Chest press' });
    // Finish is not allowed without an effort rating on exercises with done sets.
    await typeValue(chest, /starting load: .*Tap to type/, '100');
    await waitFor(() =>
      expect(within(chest).getAllByText('100 lb').length).toBeGreaterThan(0),
    );
    for (let i = 1; i <= 5; i++) {
      fireEvent.click(within(chest).getByRole('button', { name: `Mark done, Set ${i}` }));
    }
    // The rest timer starts after a set.
    expect(
      await screen.findByRole('timer', { name: 'Rest time left' }),
    ).toBeInTheDocument();

    fireEvent.click(button('Finish session'));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Rate how each exercise felt',
    );
    expect(await getActiveSession()).toBeDefined();

    fireEvent.click(within(chest).getByRole('radio', { name: 'Easy' }));
    const pushdown = screen.getByRole('region', { name: 'Triceps pushdown' });
    await typeValue(pushdown, /starting load: .*Tap to type/, '50');
    await waitFor(() =>
      expect(within(pushdown).getAllByText('50 lb').length).toBeGreaterThan(0),
    );
    for (let i = 1; i <= 5; i++) {
      fireEvent.click(
        within(pushdown).getByRole('button', { name: `Mark done, Set ${i}` }),
      );
    }
    fireEvent.click(within(pushdown).getByRole('radio', { name: 'Hard' }));
    // Wait for the writes to land, as a person would.
    await waitFor(async () => {
      expect(await db.liftSets.filter((r) => r.done).count()).toBe(10);
      expect((await getActiveSession())?.exercises.map((e) => e.effort)).toEqual([
        'easy',
        'hard',
      ]);
    });
    fireEvent.click(button('Finish session'));

    expect(
      await screen.findByRole('heading', { name: 'Session done' }),
    ).toBeInTheDocument();
    const next = screen.getByRole('list', { name: 'Next time' });
    expect(next).toHaveTextContent('Chest press: 5 x 10 at 110 lb');
    expect(next).toHaveTextContent('Triceps pushdown: 5 x 10 at 50 lb');
    expect(screen.getByRole('list', { name: 'Totals' })).toHaveTextContent(
      'Work sets: 10',
    );
    expect(await getActiveSession()).toBeUndefined();
    expect((await db.exerciseState.get('chest_press'))?.load).toBe(110);
  });
});

describe('a full home session', () => {
  it('logs bodyweight work and saves the ladder state', async () => {
    renderAt();
    fireEvent.click(await screen.findByRole('radio', { name: 'Home' }));
    await waitFor(() => expect(names().length).toBeGreaterThan(0));
    fireEvent.click(button('Start session'));

    await screen.findAllByRole('region');
    for (const region of screen.getAllByRole('region')) {
      const level = within(region)
        .queryAllByRole('radio')
        .find(() => true);
      const groups = within(region).queryAllByRole('radiogroup');
      const levelGroup = groups.find((g) =>
        /level|band/.test(g.getAttribute('aria-label') ?? ''),
      );
      if (levelGroup) fireEvent.click(within(levelGroup).getAllByRole('radio')[0]);
      void level;
      for (const b of within(region).getAllByRole('button', { name: /^Mark done, / })) {
        fireEvent.click(b);
      }
      const effort = groups.find((g) =>
        /effort/.test(g.getAttribute('aria-label') ?? ''),
      )!;
      fireEvent.click(within(effort).getByRole('radio', { name: 'Solid' }));
    }
    fireEvent.click(button('Finish session'));
    expect(
      await screen.findByRole('heading', { name: 'Session done' }),
    ).toBeInTheDocument();
    expect(await db.exerciseState.count()).toBeGreaterThan(0);
    expect(screen.getByRole('list', { name: 'Next time' })).toBeInTheDocument();
    expect((await db.liftSessions.toArray())[0]).toMatchObject({
      location: 'home',
      status: 'done',
    });
  });
});

describe('resuming', () => {
  it('opens the session in progress after a reload, with the sets already done', async () => {
    renderAt();
    await waitFor(() => expect(names()).toHaveLength(4));
    fireEvent.click(button('Start session'));
    const chest = await screen.findByRole('region', { name: 'Chest press' });
    await typeValue(chest, /starting load: .*Tap to type/, '100');
    await waitFor(() =>
      expect(within(chest).getAllByText('100 lb').length).toBeGreaterThan(0),
    );
    fireEvent.click(within(chest).getByRole('button', { name: 'Mark done, Set 1' }));
    const id = (await getActiveSession())!.id;
    // The tap shows at once and saves in the background. Wait for the save, as a person would.
    await waitFor(async () =>
      expect(await db.liftSets.filter((r) => r.done).count()).toBe(1),
    );

    // A fresh mount stands for a reload: everything comes from the database.
    document.body.innerHTML = '';
    renderAt(`/lift/session/${id}`);
    const again = await screen.findByRole('region', { name: 'Chest press' });
    expect(
      within(again).getByRole('button', { name: 'Undo Set 1 done' }),
    ).toBeInTheDocument();
  });
});

describe('logging controls', () => {
  async function startChest() {
    renderAt();
    await waitFor(() => expect(names()).toHaveLength(4));
    fireEvent.click(button('Start session'));
    const chest = await screen.findByRole('region', { name: 'Chest press' });
    await typeValue(chest, /starting load: .*Tap to type/, '100');
    await waitFor(() =>
      expect(within(chest).getAllByText('100 lb').length).toBeGreaterThan(0),
    );
    return chest;
  }

  it('blocks a set with no load, and checks typed numbers', async () => {
    renderAt();
    await waitFor(() => expect(names()).toHaveLength(4));
    fireEvent.click(button('Start session'));
    const chest = await screen.findByRole('region', { name: 'Chest press' });
    expect(
      within(chest).getByRole('button', { name: 'Mark done, Set 1' }),
    ).toBeDisabled();
    fireEvent.click(
      within(chest).getByRole('button', { name: /starting load: .*Tap to type/ }),
    );
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByRole('spinbutton'), { target: { value: '-5' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      'Enter a number from 0 to 2000.',
    );
  });

  it('runs the rest timer: starts on done, adds 30 s, skips', async () => {
    const chest = await startChest();
    expect(screen.queryByRole('timer')).not.toBeInTheDocument();
    fireEvent.click(within(chest).getByRole('button', { name: 'Mark done, Set 1' }));
    const timer = await screen.findByRole('timer', { name: 'Rest time left' });
    expect(timer).toHaveTextContent(/1:(29|30)/);
    fireEvent.click(button('+30 s'));
    await waitFor(() => expect(timer).toHaveTextContent(/1:(5|6)\d|2:00/));
    fireEvent.click(button('Skip'));
    expect(screen.queryByRole('timer')).not.toBeInTheDocument();
  });

  it('adds and removes a set, and moves reps with the stepper', async () => {
    const chest = await startChest();
    fireEvent.click(within(chest).getByRole('button', { name: 'Add a set' }));
    await waitFor(() =>
      expect(
        within(chest).getByRole('button', { name: 'Mark done, Set 6' }),
      ).toBeInTheDocument(),
    );
    fireEvent.click(within(chest).getByRole('button', { name: 'Remove Set 6' }));
    await waitFor(() =>
      expect(
        within(chest).queryByRole('button', { name: 'Mark done, Set 6' }),
      ).toBeNull(),
    );
    fireEvent.click(within(chest).getByRole('button', { name: 'Decrease Set 1 reps' }));
    await waitFor(async () => {
      const first = (await db.liftSets.toArray()).find(
        (r) => r.kind === 'working' && r.order === 0,
      );
      expect(first?.reps).toBe(9);
    });
  });

  it('keeps a note for the next session', async () => {
    const chest = await startChest();
    const note = within(chest).getByRole('textbox', { name: 'Chest press note' });
    fireEvent.change(note, { target: { value: 'Seat 4' } });
    fireEvent.blur(note);
    await waitFor(async () =>
      expect((await db.exerciseState.get('chest_press'))?.notes).toBe('Seat 4'),
    );
  });
});

describe('review fixes in the UI', () => {
  it('unlocks the audio on the done tap, names the exercise in the rest, and keeps done sets', async () => {
    const spy = vi.spyOn(signals, 'prepareAudio');
    renderAt();
    await waitFor(() => expect(names()).toHaveLength(4));
    fireEvent.click(button('Start session'));
    const chest = await screen.findByRole('region', { name: 'Chest press' });
    await typeValue(chest, /starting load: .*Tap to type/, '100');
    await waitFor(() =>
      expect(within(chest).getAllByText('100 lb').length).toBeGreaterThan(0),
    );
    fireEvent.click(within(chest).getByRole('button', { name: 'Mark done, Set 1' }));
    expect(await screen.findByText('Rest after Chest press, set 1')).toBeInTheDocument();
    expect(spy).toHaveBeenCalled();
    // A done set has no Remove button. A set not done still has one.
    expect(within(chest).queryByRole('button', { name: 'Remove Set 1' })).toBeNull();
    expect(
      within(chest).getByRole('button', { name: 'Remove Set 2' }),
    ).toBeInTheDocument();
    spy.mockRestore();
  });

  it('names the ladder level in the next-time list for a seed exercise', async () => {
    renderAt();
    fireEvent.click(await screen.findByRole('radio', { name: 'Home' }));
    await waitFor(() => expect(names()).toContain('Push-up progression'));
    for (const n of [...names()])
      if (n !== 'Push-up progression') fireEvent.click(button(`Remove ${n}`));
    fireEvent.click(button('Start session'));
    const region = await screen.findByRole('region', { name: 'Push-up progression' });
    const level = within(region).getByRole('radiogroup', { name: /level/ });
    fireEvent.click(within(level).getAllByRole('radio')[1]);
    await waitFor(() =>
      expect(within(level).getAllByRole('radio')[1]).toHaveAttribute(
        'aria-checked',
        'true',
      ),
    );
    for (const b of within(region).getAllByRole('button', { name: /^Mark done, / }))
      fireEvent.click(b);
    await waitFor(async () =>
      expect(await db.liftSets.filter((r) => r.done).count()).toBe(3),
    );
    fireEvent.click(within(region).getByRole('radio', { name: 'Solid' }));
    await waitFor(async () =>
      expect((await getActiveSession())?.exercises[0].effort).toBe('solid'),
    );
    fireEvent.click(button('Finish session'));
    const next = await screen.findByRole('list', { name: 'Next time' });
    expect(next).toHaveTextContent('Push-up progression: 3 x 6: Incline push-up');
  });
});

describe('same weight for every set', () => {
  async function startChestOnly() {
    renderAt();
    await waitFor(() => expect(names()).toHaveLength(4));
    for (const n of [
      'Overhead shoulder press',
      'Overhead triceps extension',
      'Triceps pushdown',
    ]) {
      fireEvent.click(button(`Remove ${n}`));
    }
    fireEvent.click(button('Start session'));
    return screen.findByRole('region', { name: 'Chest press' });
  }

  const loadOf = async (setNo: number) =>
    (await db.liftSets.toArray()).filter(
      (s) => s.exerciseId === 'chest_press' && s.kind === 'working',
    )[setNo - 1].load;

  it('shows one weight box per exercise and sets every set from it', async () => {
    const chest = await startChestOnly();
    // No weight box on the working sets.
    expect(within(chest).queryByRole('group', { name: /Set 1 load/ })).toBeNull();
    await typeValue(chest, /starting load: .*Tap to type/, '100');
    await waitFor(async () => {
      expect(await loadOf(1)).toBe(100);
      expect(await loadOf(5)).toBe(100);
    });
  });

  it('a change after a set is done leaves the done set and updates the rest', async () => {
    const chest = await startChestOnly();
    await typeValue(chest, /starting load: .*Tap to type/, '100');
    await waitFor(async () => expect(await loadOf(5)).toBe(100));
    const set1 = within(chest).getByRole('button', { name: 'Mark done, Set 1' });
    await waitFor(() => expect(set1).toBeEnabled());
    fireEvent.click(set1);
    await waitFor(async () =>
      expect(await db.liftSets.filter((r) => r.done).count()).toBe(1),
    );
    await typeValue(chest, /(starting load|weight for all sets): .*Tap to type/, '110');
    await waitFor(async () => expect(await loadOf(2)).toBe(110));
    expect(await loadOf(1)).toBe(100);
    expect(await loadOf(5)).toBe(110);
  });

  it('blocks a set until the shared weight is set', async () => {
    const chest = await startChestOnly();
    expect(
      within(chest).getAllByText('Set the weight for all sets first.').length,
    ).toBeGreaterThan(0);
    expect(
      within(chest).getByRole('button', { name: 'Mark done, Set 1' }),
    ).toBeDisabled();
  });

  it('turned off, every set has its own weight box', async () => {
    await saveSettings({ sameLoadAllSets: false });
    const chest = await startChestOnly();
    await typeValue(chest, /starting load: .*Tap to type/, '100');
    await waitFor(() =>
      expect(within(chest).getAllByText('100 lb').length).toBeGreaterThan(1),
    );
    expect(within(chest).getByRole('group', { name: /Set 1 load/ })).toBeInTheDocument();
  });
});

describe('the starting load box (Phase 13)', () => {
  async function openSquat() {
    const session = await beginSession({ ids: ['squat'], focus: 'legs' });
    renderAt(`/lift/session/${session.id}`);
    return screen.findByRole('region', { name: 'Squat' });
  }

  it('steps by 5 lb from 0 and does not snap to the bar', async () => {
    const squat = await openSquat();
    fireEvent.click(
      within(squat).getByRole('button', { name: 'Increase Squat starting load' }),
    );
    await waitFor(() =>
      expect(
        within(squat).getByRole('button', { name: /starting load: 5 lb/ }),
      ).toBeInTheDocument(),
    );
    expect(within(squat).getByText(/less than the 45 lb bar/)).toBeInTheDocument();
    fireEvent.click(
      within(squat).getByRole('button', { name: 'Increase Squat starting load' }),
    );
    await waitFor(() =>
      expect(
        within(squat).getByRole('button', { name: /starting load: 10 lb/ }),
      ).toBeInTheDocument(),
    );
  });

  it('takes a typed load such as 62.5', async () => {
    const squat = await openSquat();
    await typeValue(squat, /starting load: .*Tap to type/, '62.5');
    await waitFor(() =>
      expect(
        within(squat).getByRole('button', { name: /starting load: 62.5 lb/ }),
      ).toBeInTheDocument(),
    );
    expect(within(squat).queryByText(/less than the/)).toBeNull();
  });

  it('uses the bar set in Settings for the note', async () => {
    await saveSettings({ bar: 'light' });
    const squat = await openSquat();
    await typeValue(squat, /starting load: .*Tap to type/, '30');
    expect(await within(squat).findByText(/less than the 35 lb bar/)).toBeInTheDocument();
  });
});

describe('swapping inside a session (Phase 13)', () => {
  it('swaps an exercise in place and keeps the other sets', async () => {
    const session = await beginSession({
      ids: ['chest_press', 'triceps_pushdown'],
      focus: 'push',
    });
    const before = await getSessionSets(session.id);
    const triceps = before.filter((s) => s.exerciseId === 'triceps_pushdown');
    await updateSet(triceps[0].id, { load: 50 });
    renderAt(`/lift/session/${session.id}`);
    await screen.findByRole('region', { name: 'Chest press' });
    fireEvent.click(button('Swap Chest press'));
    const dialog = await screen.findByRole('dialog', { name: 'Swap exercise' });
    const option = within(dialog).getAllByRole('button')[0];
    const picked = option.querySelector('span')!.textContent!;
    fireEvent.click(option);
    expect(await screen.findByRole('region', { name: picked })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Chest press' })).toBeNull();
    const after = await getSessionSets(session.id);
    expect(
      after.filter((s) => s.exerciseId === 'triceps_pushdown').map((s) => s.id),
    ).toEqual(triceps.map((s) => s.id));
    expect(after.find((s) => s.id === triceps[0].id)?.load).toBe(50);
    expect(after.some((s) => s.exerciseId === 'chest_press')).toBe(false);
    const active = await getActiveSession();
    expect(active?.exercises.map((e) => e.exerciseId)[1]).toBe('triceps_pushdown');
    expect(active?.exercises[0].exerciseId).not.toBe('chest_press');
  });

  it('turns Swap off once a set of that exercise is done', async () => {
    const session = await beginSession({ ids: ['chest_press'], focus: 'push' });
    const [first] = await getSessionSets(session.id);
    await updateSet(first.id, { load: 100, done: true });
    renderAt(`/lift/session/${session.id}`);
    await screen.findByRole('region', { name: 'Chest press' });
    expect(button('Swap Chest press')).toBeDisabled();
    await expect(
      swapSessionExercise(session.id, 'chest_press', 'pec_deck'),
    ).rejects.toThrow('done sets');
  });

  it('refuses an exercise already in the session', async () => {
    const session = await beginSession({
      ids: ['chest_press', 'pec_deck'],
      focus: 'push',
    });
    await expect(
      swapSessionExercise(session.id, 'chest_press', 'pec_deck'),
    ).rejects.toThrow('already in this session');
  });
});
