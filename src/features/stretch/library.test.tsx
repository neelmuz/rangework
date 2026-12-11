import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../../App';
import { db } from '../../data/db';
import { completeOnboarding } from '../../data/onboarding';
import { saveSettings } from '../../data/repos';
import { saveCustomStretch, saveManualRoutine } from '../../data/stretch';
import { defaultDraft } from '../../domain/onboarding';
import { seedStretches } from '../../data/seed';
import { libraryItems, searchLibrary, stretchDetails } from './plan';

const SEED_COUNT = seedStretches().length;

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const type = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

const customInput = {
  name: 'Neck roll',
  target: 'Neck and upper back',
  kind: 'Dynamic' as const,
  secs: 30,
  sides: ['Left', 'Right'],
  cues: ['Tilt the ear toward the shoulder.'],
  feel: 'Gentle pull.',
  easy: 'Smaller range.',
  avoid: 'No backward roll.',
  pose: 'neck',
};

/** The form renders once the settings have loaded, so wait for its first field. */
async function openForm() {
  renderAt('/stretch/library/new');
  await screen.findByLabelText('Name');
}

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  await completeOnboarding(defaultDraft());
});

describe('search helpers', () => {
  const items = libraryItems([]);

  it('lists every seed stretch', () => {
    expect(items).toHaveLength(SEED_COUNT);
    expect(new Set(items.map((i) => i.id)).size).toBe(SEED_COUNT);
    expect(items.every((i) => !i.custom && i.cues.length > 0)).toBe(true);
  });

  it('matches name or target, ignoring case and spaces at the ends', () => {
    expect(searchLibrary(items, '').length).toBe(SEED_COUNT);
    expect(searchLibrary(items, '   ').length).toBe(SEED_COUNT);
    const byName = searchLibrary(items, '  HAMSTRING ');
    expect(byName.map((i) => i.id)).toContain('ham');
    const target = stretchDetails('quad', [])!.target;
    expect(searchLibrary(items, target.toUpperCase()).map((i) => i.id)).toContain('quad');
    expect(searchLibrary(items, 'zzzz')).toEqual([]);
  });

  it('puts custom stretches after the seed ones', async () => {
    const result = await saveCustomStretch(customInput);
    if (!result.ok) throw new Error('setup');
    const all = libraryItems([result.value]);
    expect(all).toHaveLength(SEED_COUNT + 1);
    expect(all.at(-1)).toMatchObject({ name: 'Neck roll', custom: true, source: null });
  });
});

describe('library screen', () => {
  it('lists every stretch and filters as you type', async () => {
    renderAt('/stretch/library');
    expect(
      await screen.findByText(`${SEED_COUNT} stretches. Tap one for cues and notes.`),
    ).toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'Stretches' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(SEED_COUNT);

    type('Search stretches', 'hamstring');
    const shown = within(screen.getByRole('list', { name: 'Stretches' })).getAllByRole(
      'listitem',
    );
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.length).toBeLessThan(SEED_COUNT);
    expect(
      within(screen.getByRole('list', { name: 'Stretches' })).getByText(
        'Supine hamstring',
      ),
    ).toBeInTheDocument();

    type('Search stretches', 'qqqq');
    expect(screen.getByRole('status')).toHaveTextContent(
      'No stretches match that search.',
    );
    expect(screen.queryByRole('list', { name: 'Stretches' })).not.toBeInTheDocument();
  });

  it('opens cues, notes, the pose picture and the source for a stretch', async () => {
    renderAt('/stretch/library');
    const ham = stretchDetails('ham', [])!;
    fireEvent.click(await screen.findByRole('button', { name: new RegExp(ham.name) }));

    const dialog = await screen.findByRole('dialog', { name: ham.name });
    expect(
      within(dialog).getByRole('img', {
        name: `${ham.name}: setup and stretch positions`,
      }),
    ).toBeInTheDocument();
    expect(within(dialog).getByText(ham.cues[0])).toBeInTheDocument();
    expect(within(dialog).getByText(`You should feel: ${ham.feel}`)).toBeInTheDocument();
    expect(within(dialog).getByText(`Easier: ${ham.easy}`)).toBeInTheDocument();
    expect(within(dialog).getByText(`Avoid: ${ham.avoid}`)).toBeInTheDocument();
    const link = within(dialog).getByRole('link', { name: ham.source!.label });
    expect(link).toHaveAttribute('href', ham.source!.url);
    // Built-in stretches cannot be deleted.
    expect(
      within(dialog).queryByRole('button', { name: 'Delete this stretch' }),
    ).not.toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('links to the custom stretch form', async () => {
    renderAt('/stretch/library');
    fireEvent.click(await screen.findByRole('link', { name: 'Add a custom stretch' }));
    expect(
      await screen.findByRole('heading', { name: 'Add a custom stretch' }),
    ).toBeInTheDocument();
  });

  it('is reachable from the Stretch tab', async () => {
    renderAt('/stretch');
    fireEvent.click(await screen.findByRole('link', { name: 'Stretch library' }));
    expect(
      await screen.findByRole('heading', { name: 'Stretch library' }),
    ).toBeInTheDocument();
  });
});

describe('custom stretch form', () => {
  it('shows a message for each bad field and saves nothing', async () => {
    await openForm();
    fireEvent.click(await screen.findByRole('button', { name: 'Save stretch' }));

    const alerts = await screen.findAllByRole('alert');
    const text = alerts.map((a) => a.textContent).join(' | ');
    expect(text).toContain('Enter a name');
    expect(text).toContain('Enter 1 to 20 cues');
    expect(await db.stretchExercises.count()).toBe(0);
    // Still on the form.
    expect(
      screen.getByRole('heading', { name: 'Add a custom stretch' }),
    ).toBeInTheDocument();
  });

  it('rejects a name that is too long', async () => {
    await openForm();
    type('Name', 'x'.repeat(101));
    type('Cues', 'A cue.');
    fireEvent.click(await screen.findByRole('button', { name: 'Save stretch' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Enter a name of up to 100 characters.',
    );
    expect(await db.stretchExercises.count()).toBe(0);
  });

  it('rejects more than 20 cues and a cue that is too long', async () => {
    await openForm();
    type('Name', 'Stretch');
    type('Cues', Array.from({ length: 21 }, (_, i) => `Cue ${i}`).join('\n'));
    fireEvent.click(await screen.findByRole('button', { name: 'Save stretch' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Enter 1 to 20 cues');
    type('Cues', 'y'.repeat(501));
    fireEvent.click(button('Save stretch'));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('Enter 1 to 20 cues'),
    );
    expect(await db.stretchExercises.count()).toBe(0);
  });

  it('saves a stretch, drops blank cue lines, and shows it in the library', async () => {
    await openForm();
    type('Name', '  Neck roll  ');
    type('Target area', 'Neck');
    type('Cues', 'Tilt gently.\n\n  Keep shoulders low.  \n');
    type('What you should feel', 'Light stretch.');
    type('Easier option', 'Smaller range.');
    type('What to avoid', 'Rolling back.');
    fireEvent.click(screen.getByRole('radio', { name: 'Dynamic' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Alternate' }));
    fireEvent.click(screen.getByRole('button', { name: 'Increase hold time' }));
    fireEvent.click(button('Save stretch'));

    expect(
      await screen.findByRole('heading', { name: 'Stretch library' }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText(`${SEED_COUNT + 1} stretches. Tap one for cues and notes.`),
    ).toBeInTheDocument();

    const [row] = await db.stretchExercises.toArray();
    expect(row).toMatchObject({
      name: 'Neck roll',
      target: 'Neck',
      kind: 'Dynamic',
      secs: 35,
      sides: ['Alternate'],
      cues: ['Tilt gently.', 'Keep shoulders low.'],
      feel: 'Light stretch.',
      easy: 'Smaller range.',
      avoid: 'Rolling back.',
      pose: 'custom',
    });
    expect(row.id).toMatch(/^custom_/);

    const item = screen.getByRole('button', { name: /Neck roll/ });
    expect(item).toHaveTextContent('Neck · Custom');
  });

  it('starts the hold time from the Settings default', async () => {
    await saveSettings({ defaultHoldSec: 45 });
    await openForm();
    expect(await screen.findByLabelText('hold time')).toHaveTextContent('45 s');
  });

  it('defaults to left and right, and maps each side choice', async () => {
    await openForm();
    expect(
      await screen.findByRole('radio', { name: 'Left, then right' }),
    ).toHaveAttribute('aria-checked', 'true');
    type('Name', 'Both sides');
    type('Cues', 'A cue.');
    fireEvent.click(screen.getByRole('radio', { name: 'Both sides together' }));
    fireEvent.click(button('Save stretch'));
    await screen.findByRole('heading', { name: 'Stretch library' });
    expect((await db.stretchExercises.toArray())[0].sides).toEqual(['Both']);
  });

  it('previews the chosen pose with the typed name', async () => {
    await openForm();
    expect(
      await screen.findByRole('img', {
        name: 'Your stretch: setup and stretch positions',
      }),
    ).toBeInTheDocument();
    type('Name', 'Wall chest opener');
    fireEvent.change(screen.getByLabelText('Pose picture'), {
      target: { value: 'chest' },
    });
    expect(
      screen.getByRole('img', { name: 'Wall chest opener: setup and stretch positions' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Open arms; elbows ease backward; ribs do not flare.'),
    ).toBeInTheDocument();
    // The pose list offers a plain figure first, then one drawing per built-in stretch.
    const options = within(screen.getByLabelText('Pose picture')).getAllByRole('option');
    expect(options).toHaveLength(SEED_COUNT + 1);
    expect(options[0]).toHaveTextContent('Plain standing figure');
  });

  it('cancels back to the library without saving', async () => {
    await openForm();
    type('Name', 'Draft');
    fireEvent.click(await screen.findByRole('link', { name: 'Cancel' }));
    expect(
      await screen.findByRole('heading', { name: 'Stretch library' }),
    ).toBeInTheDocument();
    expect(await db.stretchExercises.count()).toBe(0);
  });

  it('labels every field', async () => {
    await openForm();
    await screen.findByRole('heading', { name: 'Add a custom stretch' });
    for (const label of [
      'Name',
      'Target area',
      'Cues',
      'What you should feel',
      'Easier option',
      'What to avoid',
      'Pose picture',
    ]) {
      expect(screen.getByLabelText(label)).toBeInTheDocument();
    }
  });
});

describe('deleting a custom stretch', () => {
  it('asks first, then removes it from the library and from edited routines', async () => {
    const saved = await saveCustomStretch(customInput);
    if (!saved.ok) throw new Error('setup');
    const id = saved.value.id;
    await saveManualRoutine(1, [
      { id, secs: 30, rest: 0, rounds: 2, sides: ['Left', 'Right'] },
      { id: 'ham', secs: 30, rest: 0, rounds: 2, sides: ['Left', 'Right'] },
    ]);

    renderAt('/stretch/library');
    fireEvent.click(await screen.findByRole('button', { name: /Neck roll/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Neck roll' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete this stretch' }));

    const confirm = await screen.findByRole('dialog', { name: 'Delete this stretch?' });
    // Cancel keeps it.
    fireEvent.click(within(confirm).getByRole('button', { name: 'Cancel' }));
    await waitFor(() =>
      expect(
        screen.queryByRole('dialog', { name: 'Delete this stretch?' }),
      ).not.toBeInTheDocument(),
    );
    expect(await db.stretchExercises.count()).toBe(1);

    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'Neck roll' })).getByRole('button', {
        name: 'Delete this stretch',
      }),
    );
    const again = await screen.findByRole('dialog', { name: 'Delete this stretch?' });
    fireEvent.click(within(again).getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await db.stretchExercises.count()).toBe(0);
    expect((await db.stretchRoutines.get(1))?.rows.map((r) => r.id)).toEqual(['ham']);
    expect(
      await screen.findByText(`${SEED_COUNT} stretches. Tap one for cues and notes.`),
    ).toBeInTheDocument();
  });
});
