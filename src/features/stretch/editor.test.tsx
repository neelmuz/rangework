import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../../App';
import { db } from '../../data/db';
import { completeOnboarding } from '../../data/onboarding';
import { saveCustomStretch, saveManualRoutine } from '../../data/stretch';
import { defaultDraft } from '../../domain/onboarding';
import { SEED_LOOKUP } from '../../test/stretchFixtures';
import { MAX_ROWS } from './EditorScreen';

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const names = () =>
  within(screen.getByRole('list', { name: 'Routine rows' }))
    .getAllByRole('listitem')
    .map((li) => li.querySelector('span')?.textContent);

const QUAD = SEED_LOOKUP.quad.name;
const HAM = SEED_LOOKUP.ham.name;
const LUNGE = SEED_LOOKUP.lunge.name;

const THREE = [
  { id: 'lunge', secs: 30, rest: 0, rounds: 2, sides: ['Left', 'Right'] },
  { id: 'quad', secs: 40, rest: 0, rounds: 1, sides: ['Left', 'Right'] },
  { id: 'ham', secs: 20, rest: 0, rounds: 3, sides: ['Both'] },
];

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  await completeOnboarding(defaultDraft());
});

describe('opening the editor', () => {
  it('opens from the Stretch tab with the suggested routine', async () => {
    renderAt('/stretch');
    fireEvent.click(await screen.findByRole('button', { name: 'Edit routine' }));
    expect(
      await screen.findByRole('heading', { name: 'Edit routine' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Front of hips & quads · about \d+ min/)).toBeInTheDocument();
    expect(names()).toHaveLength(4);
  });

  it('starts from the saved edit when there is one', async () => {
    await saveManualRoutine(0, THREE);
    renderAt('/stretch/edit/0');
    await screen.findByRole('heading', { name: 'Edit routine' });
    expect(names()).toEqual([LUNGE, QUAD, HAM]);
    expect(screen.getByText('40 s · 1 round · Left / Right')).toBeInTheDocument();
  });

  it('has no Edit button for the quick routine', async () => {
    renderAt('/stretch');
    fireEvent.click(await screen.findByRole('radio', { name: 'Quick full body' }));
    await screen.findByRole('heading', { name: 'Quick full body' });
    expect(
      screen.queryByRole('button', { name: 'Edit routine' }),
    ).not.toBeInTheDocument();
  });

  it.each(['7', 'x', '-1'])(
    'sends region "%s" back to the Stretch tab',
    async (region) => {
      renderAt(`/stretch/edit/${region}`);
      expect(await screen.findByRole('heading', { name: 'Stretch' })).toBeInTheDocument();
    },
  );

  it('shows the name of a stretch that no longer exists as its id, and lets it be removed', async () => {
    await saveManualRoutine(0, [
      { id: 'custom_gone', secs: 30, rest: 0, rounds: 2, sides: ['Both'] },
      THREE[0],
    ]);
    renderAt('/stretch/edit/0');
    await screen.findByRole('heading', { name: 'Edit routine' });
    expect(names()).toEqual(['custom_gone', LUNGE]);
    fireEvent.click(button('Remove custom_gone'));
    expect(names()).toEqual([LUNGE]);
  });
});

describe('changing rows', () => {
  async function open() {
    await saveManualRoutine(0, THREE);
    renderAt('/stretch/edit/0');
    await screen.findByRole('heading', { name: 'Edit routine' });
  }

  it('moves rows up and down, and disables the ends', async () => {
    await open();
    expect(button(`Move ${LUNGE} up`)).toBeDisabled();
    expect(button(`Move ${HAM} down`)).toBeDisabled();

    fireEvent.click(button(`Move ${LUNGE} down`));
    expect(names()).toEqual([QUAD, LUNGE, HAM]);
    fireEvent.click(button(`Move ${HAM} up`));
    expect(names()).toEqual([QUAD, HAM, LUNGE]);
    fireEvent.click(button(`Move ${HAM} up`));
    expect(names()).toEqual([HAM, QUAD, LUNGE]);
    expect(button(`Move ${HAM} up`)).toBeDisabled();
  });

  it('removes a row', async () => {
    await open();
    fireEvent.click(button(`Remove ${QUAD}`));
    expect(names()).toEqual([LUNGE, HAM]);
  });

  it('edits hold time, rounds and sides', async () => {
    await open();
    fireEvent.click(button(`Edit ${QUAD}`));
    const dialog = await screen.findByRole('dialog', { name: `Edit ${QUAD}` });

    fireEvent.click(within(dialog).getByRole('button', { name: 'Increase hold time' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Increase rounds' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Increase rounds' }));
    fireEvent.click(within(dialog).getByRole('radio', { name: 'Alternate' }));
    expect(within(dialog).getByLabelText('hold time')).toHaveTextContent('45 s');
    expect(within(dialog).getByLabelText('rounds')).toHaveTextContent('3');

    fireEvent.click(within(dialog).getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByText('45 s · 3 rounds · Alternate')).toBeInTheDocument();
  });

  it('keeps hold time between 5 and 600 s and rounds between 1 and 10', async () => {
    await saveManualRoutine(0, [
      { id: 'quad', secs: 5, rest: 0, rounds: 1, sides: ['Both'] },
    ]);
    renderAt('/stretch/edit/0');
    fireEvent.click(await screen.findByRole('button', { name: `Edit ${QUAD}` }));
    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByRole('button', { name: 'Decrease hold time' }),
    ).toBeDisabled();
    expect(
      within(dialog).getByRole('button', { name: 'Decrease rounds' }),
    ).toBeDisabled();
    for (let i = 0; i < 12; i++)
      fireEvent.click(within(dialog).getByRole('button', { name: 'Increase rounds' }));
    expect(within(dialog).getByLabelText('rounds')).toHaveTextContent('10');
    expect(
      within(dialog).getByRole('button', { name: 'Increase rounds' }),
    ).toBeDisabled();
  });

  it('keeps the sides of a stretch that does not use the three standard choices', async () => {
    await saveManualRoutine(0, [
      { id: 'swing', secs: 60, rest: 0, rounds: 2, sides: ['30s each leg'] },
    ]);
    renderAt('/stretch/edit/0');
    fireEvent.click(
      await screen.findByRole('button', {
        name: new RegExp(`^Edit ${SEED_LOOKUP.swing.name}`),
      }),
    );
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('radio', { name: '30s each leg' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    fireEvent.click(within(dialog).getByRole('radio', { name: '30s each leg' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Done' }));
    expect(screen.getByText('60 s · 2 rounds · 30s each leg')).toBeInTheDocument();
  });
});

describe('adding stretches', () => {
  it('adds a stretch from the library with its own time, two rounds and its sides', async () => {
    await saveManualRoutine(0, [THREE[0]]);
    renderAt('/stretch/edit/0');
    await screen.findByRole('heading', { name: 'Edit routine' });

    fireEvent.click(button('Add a stretch'));
    const dialog = await screen.findByRole('dialog', { name: 'Add a stretch' });
    fireEvent.change(within(dialog).getByLabelText('Search stretches'), {
      target: { value: 'butterfly' },
    });
    fireEvent.click(
      within(dialog).getByRole('button', { name: `Add ${SEED_LOOKUP.butterfly.name}` }),
    );

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(names()).toEqual([LUNGE, SEED_LOOKUP.butterfly.name]);
    expect(
      screen.getByText(`${SEED_LOOKUP.butterfly.secs} s · 2 rounds · Both`),
    ).toBeInTheDocument();
  });

  it('can add the same stretch twice', async () => {
    await saveManualRoutine(0, [THREE[0]]);
    renderAt('/stretch/edit/0');
    for (let i = 0; i < 2; i++) {
      fireEvent.click(await screen.findByRole('button', { name: 'Add a stretch' }));
      fireEvent.click(
        within(await screen.findByRole('dialog')).getByRole('button', {
          name: `Add ${QUAD}`,
        }),
      );
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    }
    expect(names()).toEqual([LUNGE, QUAD, QUAD]);
  });

  it('shows a message when the search finds nothing', async () => {
    renderAt('/stretch/edit/0');
    fireEvent.click(await screen.findByRole('button', { name: 'Add a stretch' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Search stretches'), {
      target: { value: 'qqqq' },
    });
    expect(within(dialog).getByRole('status')).toHaveTextContent(
      'No stretches match that search.',
    );
  });

  it('offers custom stretches and uses them in a saved routine', async () => {
    const made = await saveCustomStretch({
      name: 'Neck roll',
      target: 'Neck',
      kind: 'Dynamic',
      secs: 25,
      sides: ['Left', 'Right'],
      cues: ['Tilt gently.'],
      feel: '',
      easy: '',
      avoid: '',
      pose: 'custom',
    });
    if (!made.ok) throw new Error('setup');
    await saveManualRoutine(0, [THREE[0]]);
    renderAt('/stretch/edit/0');
    fireEvent.click(await screen.findByRole('button', { name: 'Add a stretch' }));
    fireEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', {
        name: 'Add Neck roll',
      }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByText('25 s · 2 rounds · Left / Right')).toBeInTheDocument();

    fireEvent.click(button('Save routine'));
    await screen.findByRole('heading', { name: 'Stretch' });
    expect((await db.stretchRoutines.get(0))?.rows.map((r) => r.id)).toEqual([
      'lunge',
      made.value.id,
    ]);
  });

  it(`stops at ${MAX_ROWS} stretches`, async () => {
    const many = Array.from({ length: MAX_ROWS }, () => ({
      id: 'quad',
      secs: 5,
      rest: 0,
      rounds: 1,
      sides: ['Both'],
    }));
    await saveManualRoutine(0, many);
    renderAt('/stretch/edit/0');
    await screen.findByRole('heading', { name: 'Edit routine' });
    expect(names()).toHaveLength(MAX_ROWS);
    expect(button('Add a stretch')).toBeDisabled();
    expect(
      screen.getByText(`A routine can have up to ${MAX_ROWS} stretches.`),
    ).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: `Remove ${QUAD}` })[0]);
    expect(button('Add a stretch')).toBeEnabled();
  });
});

describe('saving, discarding and restoring', () => {
  it('saves the edits as a manual routine and returns to the Stretch tab on that region', async () => {
    await saveManualRoutine(0, THREE);
    renderAt('/stretch/edit/0');
    await screen.findByRole('heading', { name: 'Edit routine' });
    fireEvent.click(button(`Remove ${QUAD}`));
    fireEvent.click(button(`Move ${HAM} up`));
    fireEvent.click(button('Save routine'));

    expect(await screen.findByRole('heading', { name: 'Stretch' })).toBeInTheDocument();
    // The same region is shown, marked Edited.
    expect(
      await screen.findByRole('heading', { name: 'Front of hips & quads' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Edited')).toBeInTheDocument();
    const stored = await db.stretchRoutines.get(0);
    expect(stored?.manual).toBe(true);
    expect(stored?.rows.map((r) => r.id)).toEqual(['ham', 'lunge']);
    expect(stored?.rows.every((r) => r.rest === 0)).toBe(true);
  });

  it('keeps Save off until something changes, and writes nothing for an untouched routine', async () => {
    renderAt('/stretch/edit/2');
    await screen.findByRole('heading', { name: 'Edit routine' });
    expect(button('Save routine')).toBeDisabled();
    expect(await db.stretchRoutines.count()).toBe(0);

    // A change turns Save on. Undoing it turns Save off again.
    fireEvent.click(screen.getAllByRole('button', { name: /^Remove / })[0]);
    expect(button('Save routine')).toBeEnabled();
    fireEvent.click(button('Restore suggested routine'));
    expect(button('Save routine')).toBeDisabled();
  });

  it('does not freeze a routine that was edited back to the suggested one', async () => {
    // A saved edit exists. Restoring the suggestion and saving clears it.
    await saveManualRoutine(0, [THREE[2]]);
    renderAt('/stretch/edit/0');
    await screen.findByRole('heading', { name: 'Edit routine' });
    expect(names()).toEqual([HAM]);

    fireEvent.click(button('Restore suggested routine'));
    fireEvent.click(button('Save routine'));

    expect(await screen.findByRole('heading', { name: 'Stretch' })).toBeInTheDocument();
    expect(await db.stretchRoutines.get(0)).toBeUndefined();
    // The home screen shows the suggested routine, not an Edited one.
    await screen.findByRole('heading', { name: 'Front of hips & quads' });
    expect(screen.queryByText('Edited')).not.toBeInTheDocument();
  });

  it('keeps following the band after a restore and save', async () => {
    await saveManualRoutine(0, [THREE[2]]);
    renderAt('/stretch/edit/0');
    await screen.findByRole('heading', { name: 'Edit routine' });
    fireEvent.click(button('Restore suggested routine'));
    fireEvent.click(button('Save routine'));
    await screen.findByRole('heading', { name: 'Stretch' });

    const routine = () =>
      within(screen.getByRole('list', { name: 'Routine' }))
        .getAllByRole('listitem')
        .map((li) => li.textContent);
    await screen.findByText(/Beginner · Week 1/);
    const beginner = routine();

    // The edit is gone, so a higher band gives different stretches.
    const { updateProfile } = await import('../../data/repos');
    await updateProfile({ bands: [3, 3, 3, 3, 3, 3, 3] });
    await screen.findByText(/Athlete \/ very flexible · Week 1/);
    expect(routine()).not.toEqual(beginner);
  });

  it('explains a save failure in plain words, not with the raw check message', async () => {
    await saveManualRoutine(0, THREE);
    renderAt('/stretch/edit/0');
    await screen.findByRole('heading', { name: 'Edit routine' });
    fireEvent.click(button(`Remove ${QUAD}`));

    const zod = Object.assign(new Error('[{"code":"too_small","path":["secs"]}]'), {
      name: 'ZodError',
    });
    const spy = vi.spyOn(db.stretchRoutines, 'put').mockRejectedValueOnce(zod);
    try {
      fireEvent.click(button('Save routine'));
      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent(
        'Could not save. Check the hold times, rounds and sides.',
      );
      expect(alert).not.toHaveTextContent('too_small');
    } finally {
      spy.mockRestore();
    }
    // The user is still in the editor and can try again.
    expect(screen.getByRole('heading', { name: 'Edit routine' })).toBeInTheDocument();
    expect(button('Save routine')).toBeEnabled();
  });

  it('will not save an empty routine', async () => {
    await saveManualRoutine(0, [THREE[0]]);
    renderAt('/stretch/edit/0');
    await screen.findByRole('heading', { name: 'Edit routine' });
    fireEvent.click(button(`Remove ${LUNGE}`));
    expect(
      screen.getByText('No stretches yet. Add one from the library.'),
    ).toBeInTheDocument();
    expect(button('Save routine')).toBeDisabled();
  });

  it('leaves at once when nothing changed', async () => {
    await saveManualRoutine(0, THREE);
    renderAt('/stretch/edit/0');
    fireEvent.click(await screen.findByRole('button', { name: 'Discard' }));
    expect(await screen.findByRole('heading', { name: 'Stretch' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('asks before throwing away changes, and writes nothing', async () => {
    await saveManualRoutine(0, THREE);
    renderAt('/stretch/edit/0');
    await screen.findByRole('heading', { name: 'Edit routine' });
    fireEvent.click(button(`Remove ${QUAD}`));

    fireEvent.click(button('Discard'));
    const dialog = await screen.findByRole('dialog', { name: 'Discard your changes?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Keep editing' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(names()).toEqual([LUNGE, HAM]);

    fireEvent.click(button('Discard'));
    const again = await screen.findByRole('dialog', { name: 'Discard your changes?' });
    fireEvent.click(within(again).getByRole('button', { name: 'Discard changes' }));
    expect(await screen.findByRole('heading', { name: 'Stretch' })).toBeInTheDocument();
    expect((await db.stretchRoutines.get(0))?.rows).toHaveLength(3);
  });

  it('restores the suggested routine in the draft without saving it', async () => {
    await saveManualRoutine(0, [THREE[2]]);
    renderAt('/stretch/edit/0');
    await screen.findByRole('heading', { name: 'Edit routine' });
    expect(names()).toEqual([HAM]);

    fireEvent.click(button('Restore suggested routine'));
    expect(names()).toHaveLength(4);
    expect(screen.getByText(/Nothing is saved until you tap Save/)).toBeInTheDocument();
    // The stored edit is unchanged until Save.
    expect((await db.stretchRoutines.get(0))?.rows).toHaveLength(1);

    // Restoring counts as a change, so leaving asks first.
    fireEvent.click(button('Discard'));
    expect(
      await screen.findByRole('dialog', { name: 'Discard your changes?' }),
    ).toBeInTheDocument();
  });

  it('warns when the routine passes 20 minutes', async () => {
    await saveManualRoutine(0, [
      { id: 'quad', secs: 600, rest: 0, rounds: 2, sides: ['Both'] },
    ]);
    renderAt('/stretch/edit/0');
    expect(
      await screen.findByText('This routine is longer than 20 minutes.'),
    ).toBeInTheDocument();
  });

  it('shows the edited routine in a session', async () => {
    await saveManualRoutine(0, [
      { id: 'ham', secs: 5, rest: 0, rounds: 1, sides: ['Both'] },
    ]);
    const { saveSettings } = await import('../../data/repos');
    await saveSettings({ stretchWarmupSec: 0 });
    renderAt('/stretch');
    fireEvent.click(await screen.findByRole('button', { name: 'Start session' }));
    expect(await screen.findByRole('heading', { name: HAM })).toBeInTheDocument();
    expect(screen.getByText('Step 1 of 1')).toBeInTheDocument();
  });
});
