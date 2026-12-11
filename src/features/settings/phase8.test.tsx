import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../../App';
import { db } from '../../data/db';
import { loadLiftData } from '../../data/lift';
import { completeOnboarding } from '../../data/onboarding';
import { getMeta, getSettings, saveSettings, setMeta } from '../../data/repos';
import { settingsSchema } from '../../data/schemas';
import {
  checkCustomStrength,
  deleteCustomStrength,
  saveCustomStrength,
} from '../../data/strengthCustom';
import { defaultDraft } from '../../domain/onboarding';
import { proposeExercises } from '../lift/plan';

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
  document.documentElement.removeAttribute('data-accent');
  document.documentElement.removeAttribute('data-text');
});

describe('settings schema', () => {
  it('fills the Phase 8 fields for a row saved before they existed', async () => {
    const row = { ...(await getSettings()) } as Record<string, unknown>;
    delete row.accent;
    delete row.textSize;
    delete row.favoriteExercises;
    delete row.hiddenExercises;
    const parsed = settingsSchema.parse(row);
    expect(parsed.accent).toBe('sage');
    expect(parsed.textSize).toBe('default');
    expect(parsed.favoriteExercises).toEqual([]);
    expect(parsed.hiddenExercises).toEqual([]);
  });

  it('maps retired accent ids to the nearest preset', async () => {
    const row = { ...(await getSettings()) } as Record<string, unknown>;
    const map = { green: 'sage', teal: 'sage', rust: 'terracotta', slate: 'charcoal', plum: 'plum' };
    for (const [old, now] of Object.entries(map)) {
      expect(settingsSchema.parse({ ...row, accent: old }).accent).toBe(now);
    }
    expect(() => settingsSchema.parse({ ...row, accent: 'pink' })).toThrow();
  });
});

describe('Appearance', () => {
  it('sets the accent and text size on the page', async () => {
    renderAt('/settings/appearance');
    fireEvent.click(await screen.findByRole('radio', { name: 'Slate blue' }));
    await waitFor(() =>
      expect(document.documentElement.getAttribute('data-accent')).toBe('blue'),
    );
    fireEvent.click(screen.getByRole('radio', { name: 'Large' }));
    await waitFor(() =>
      expect(document.documentElement.getAttribute('data-text')).toBe('large'),
    );
    fireEvent.click(screen.getByRole('radio', { name: 'Sage' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Default' }));
    await waitFor(() => {
      expect(document.documentElement.hasAttribute('data-accent')).toBe(false);
      expect(document.documentElement.hasAttribute('data-text')).toBe(false);
    });
  });
});

describe('Program settings', () => {
  it('saves a change to sets and to failure frequency', async () => {
    renderAt('/settings/program');
    fireEvent.click(await screen.findByRole('button', { name: 'Increase phase 1 sets' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Every week' }));
    await waitFor(async () => {
      const s = await getSettings();
      expect(s.program.phases[0].sets).toBe(6);
      expect(s.program.failureFrequency).toBe('every');
    });
  });

  it('resets the numbers to the defaults', async () => {
    await saveSettings({
      program: { ...(await getSettings()).program, exercisesPerSession: 3 },
    });
    renderAt('/settings/program');
    fireEvent.click(
      await screen.findByRole('button', { name: 'Reset program numbers to defaults' }),
    );
    await waitFor(async () =>
      expect((await getSettings()).program.exercisesPerSession).toBe(4),
    );
  });

  it('starts a new cycle only after confirming', async () => {
    await setMeta({ liftStartDate: '2026-01-05' });
    renderAt('/settings/program');
    fireEvent.click(await screen.findByRole('button', { name: 'Start a new cycle' }));
    const sheet = await screen.findByRole('dialog');
    expect((await getMeta()).liftStartDate).toBe('2026-01-05');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Start new cycle' }));
    await waitFor(async () =>
      expect((await getMeta()).liftStartDate).not.toBe('2026-01-05'),
    );
    expect(await screen.findByText(/New cycle started/)).toBeInTheDocument();
  });
});

describe('Exercises settings', () => {
  it('stores favorite and hidden choices and the picker follows them', async () => {
    renderAt('/settings/exercises');
    fireEvent.click(await screen.findByRole('button', { name: 'Hide Chest press' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Favorite Lateral raises' }),
    );
    await waitFor(async () => {
      const s = await getSettings();
      expect(s.hiddenExercises).toContain('chest_press');
      expect(s.favoriteExercises).toContain('lateral_raise');
    });
    const data = await loadLiftData();
    const ids = proposeExercises(data, 'push', 'gym').map((e) => e.id);
    expect(ids).not.toContain('chest_press');
    expect(ids).toContain('lateral_raise');
    // Tapping again clears the choice.
    fireEvent.click(screen.getByRole('button', { name: 'Hide Chest press' }));
    await waitFor(async () =>
      expect((await getSettings()).hiddenExercises).not.toContain('chest_press'),
    );
  });

  it('filters the list with search', async () => {
    renderAt('/settings/exercises');
    fireEvent.change(await screen.findByRole('searchbox', { name: 'Search exercises' }), {
      target: { value: 'chest press' },
    });
    expect(screen.getByRole('button', { name: 'Hide Chest press' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Hide Lateral raises' })).toBeNull();
  });

  it('adds, edits and deletes a custom exercise', async () => {
    renderAt('/settings/exercises/new');
    fireEvent.click(await screen.findByRole('button', { name: 'Save exercise' }));
    expect(await screen.findAllByRole('alert')).not.toHaveLength(0);
    expect(await db.strengthExercises.count()).toBe(0);

    fireEvent.change(screen.getByLabelText('Name'), {
      target: { value: 'Paused floor press' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Chest' }));
    fireEvent.click(screen.getByRole('button', { name: 'Barbell' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save exercise' }));
    expect(
      await screen.findByRole('button', { name: 'Favorite Paused floor press' }),
    ).toBeInTheDocument();
    const [row] = await db.strengthExercises.toArray();
    expect(row.name).toBe('Paused floor press');
    expect(row.custom).toBe(true);
    expect(row.id.startsWith('custom-paused-floor-press')).toBe(true);
    expect(row.scheme).toBe('load');

    fireEvent.click(screen.getByRole('button', { name: 'Favorite Paused floor press' }));
    await waitFor(async () =>
      expect((await getSettings()).favoriteExercises).toContain(row.id),
    );
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete' })[0]);
    const sheet = await screen.findByRole('dialog');
    fireEvent.click(within(sheet).getByRole('button', { name: 'Delete exercise' }));
    await waitFor(async () => expect(await db.strengthExercises.count()).toBe(0));
    expect((await getSettings()).favoriteExercises).not.toContain(row.id);
  });
});

describe('checkCustomStrength', () => {
  const base = {
    name: 'Cable fly',
    focus: 'push' as const,
    primaryMuscles: ['chest'],
    equipment: ['cable'],
    kind: 'isolation' as const,
    incrementClass: 'isolation' as const,
    location: 'gym' as const,
    scheme: 'load' as const,
    cues: ['', ' Squeeze '],
  };

  it('builds a valid row and trims cues', () => {
    const r = checkCustomStrength(base);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value.cues).toEqual(['Squeeze']);
      expect(r.value.failureSetMode).toBe('true');
    }
  });

  it('uses technical failure for rep work', () => {
    const r = checkCustomStrength({ ...base, scheme: 'reps', equipment: ['bodyweight'] });
    expect(r.ok && r.value.failureSetMode).toBe('technical');
  });

  it('reports each missing field', () => {
    const r = checkCustomStrength({
      ...base,
      name: ' ',
      primaryMuscles: [],
      equipment: [],
    });
    expect(r.ok).toBe(false);
    if (!r.ok)
      expect(Object.keys(r.errors).sort()).toEqual([
        'equipment',
        'name',
        'primaryMuscles',
      ]);
  });
});

describe('custom exercise edit and delete', () => {
  const input = {
    name: 'Landmine press',
    focus: 'push' as const,
    primaryMuscles: ['chest'],
    equipment: ['barbell'],
    kind: 'compound' as const,
    incrementClass: 'upper_compound' as const,
    location: 'both' as const,
    scheme: 'load' as const,
    cues: [],
  };

  async function addWithState() {
    const r = await saveCustomStrength(input);
    if (!r.ok) throw new Error('save failed');
    const id = r.value.id;
    await db.strengthExercises.update(id, { homeAlternatives: ['rr_pushup'] });
    await db.exerciseState.put({
      exerciseId: id,
      unit: 'lb',
      load: 95,
      loadKg: 43.1,
      progress: 0,
      stallCount: 1,
      notes: '',
      phase: 2,
    });
    return id;
  }

  it('keeps progress and home swaps when only the name changes', async () => {
    const id = await addWithState();
    await saveCustomStrength({ ...input, id, name: 'Landmine press 2' });
    const row = await db.strengthExercises.get(id);
    expect(row?.name).toBe('Landmine press 2');
    expect(row?.homeAlternatives).toEqual(['rr_pushup']);
    expect((await db.exerciseState.get(id))?.load).toBe(95);
  });

  it('starts progress over when the tracking changes', async () => {
    const id = await addWithState();
    await saveCustomStrength({ ...input, id, scheme: 'reps', equipment: ['bodyweight'] });
    expect((await db.strengthExercises.get(id))?.scheme).toBe('reps');
    expect(await db.exerciseState.get(id)).toBeUndefined();
  });

  it('deletes the exercise, its progress and its list entries', async () => {
    const id = await addWithState();
    await saveSettings({ favoriteExercises: [id], hiddenExercises: [id] });
    await deleteCustomStrength(id);
    expect(await db.strengthExercises.get(id)).toBeUndefined();
    expect(await db.exerciseState.get(id)).toBeUndefined();
    const s = await getSettings();
    expect(s.favoriteExercises).toEqual([]);
    expect(s.hiddenExercises).toEqual([]);
  });

  it('refuses to delete while a session in progress uses it', async () => {
    const id = await addWithState();
    await db.liftSessions.put({
      id: 'active-1',
      date: '2026-12-09',
      location: 'gym',
      focus: 'push',
      startedAt: '2026-12-09T10:00:00.000Z',
      status: 'active',
      exercises: [
        {
          exerciseId: id,
          plan: { sets: 3, reps: 10, restSec: 90, warmups: [] } as never,
        },
      ],
    });
    await expect(deleteCustomStrength(id)).rejects.toThrow(/in progress/);
    expect(await db.strengthExercises.get(id)).toBeDefined();
  });
});
