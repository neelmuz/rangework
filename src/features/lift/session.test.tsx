import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../../App';
import { db } from '../../data/db';
import { getActiveSession } from '../../data/lift';
import { onboard } from '../../test/liftHelpers';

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
      fireEvent.click(within(chest).getByRole('button', { name: `Mark Set ${i} done` }));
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
        within(pushdown).getByRole('button', { name: `Mark Set ${i} done` }),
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
      for (const b of within(region).getAllByRole('button', { name: /^Mark .* done$/ })) {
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
    fireEvent.click(within(chest).getByRole('button', { name: 'Mark Set 1 done' }));
    const id = (await getActiveSession())!.id;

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
    expect(within(chest).getByRole('button', { name: 'Mark Set 1 done' })).toBeDisabled();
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
    fireEvent.click(within(chest).getByRole('button', { name: 'Mark Set 1 done' }));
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
        within(chest).getByRole('button', { name: 'Mark Set 6 done' }),
      ).toBeInTheDocument(),
    );
    fireEvent.click(within(chest).getByRole('button', { name: 'Remove Set 6' }));
    await waitFor(() =>
      expect(within(chest).queryByRole('button', { name: 'Mark Set 6 done' })).toBeNull(),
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
