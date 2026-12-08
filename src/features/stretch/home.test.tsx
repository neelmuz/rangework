import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../../App';
import { db } from '../../data/db';
import { completeOnboarding } from '../../data/onboarding';
import { setMeta, saveSettings, updateProfile } from '../../data/repos';
import { recordSession, saveFeedback, saveManualRoutine } from '../../data/stretch';
import { addDays, todayISO } from '../../domain/dates';
import { defaultDraft } from '../../domain/onboarding';
import { SEED_LOOKUP } from '../../test/stretchFixtures';

function renderAt(path = '/stretch') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const radio = (name: string) => screen.getByRole('radio', { name });

async function onboard() {
  await completeOnboarding(defaultDraft());
}

const rowCount = () =>
  within(screen.getByRole('list', { name: 'Routine' })).getAllByRole('listitem').length;

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe('Stretch tab', () => {
  it('suggests region 0 on a fresh install and lists its routine', async () => {
    await onboard();
    renderAt();
    expect(await screen.findByRole('heading', { name: 'Stretch' })).toBeInTheDocument();
    expect(
      screen.getByText('Suggested next. Pick another region any time.'),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: 'Front of hips & quads' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Beginner · Week 1 · about \d+ min with warm-up/),
    ).toBeInTheDocument();
    expect(rowCount()).toBe(4);
    expect(radio('Front of hips & quads')).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument();
  });

  it('suggests the region after the last session', async () => {
    await onboard();
    await recordSession({
      date: todayISO(),
      region: 2,
      quick: false,
      rows: [],
      durationSec: 600,
    });
    renderAt();
    expect(
      await screen.findByRole('heading', { name: 'Inner thighs & wide stance' }),
    ).toBeInTheDocument();
  });

  it('shows a goal region at its second turn in the rotation', async () => {
    await onboard();
    await updateProfile({ goalRegions: [4] });
    // Queue: 0, 4, 1, 2, 3, 4, 5, 6. After region 3 comes region 4 again.
    await recordSession({
      date: todayISO(),
      region: 3,
      quick: false,
      rows: [],
      durationSec: 600,
    });
    renderAt();
    expect(
      await screen.findByRole('heading', { name: 'Spine, neck & torso' }),
    ).toBeInTheDocument();
  });

  it('starts at region 0 when there is no history, even with goals', async () => {
    await onboard();
    await updateProfile({ goalRegions: [4] });
    renderAt();
    expect(
      await screen.findByRole('heading', { name: 'Front of hips & quads' }),
    ).toBeInTheDocument();
  });

  it('shows another region when a chip is picked, and the quick routine', async () => {
    await onboard();
    renderAt();
    await screen.findByRole('heading', { name: 'Front of hips & quads' });

    fireEvent.click(radio('Hamstrings & calves'));
    expect(
      await screen.findByRole('heading', { name: 'Hamstrings & calves' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Pick a region, then start.')).toBeInTheDocument();

    fireEvent.click(radio('Quick full body'));
    expect(
      await screen.findByRole('heading', { name: 'Quick full body' }),
    ).toBeInTheDocument();
    expect(rowCount()).toBe(5);
    expect(screen.getByText(/Short holds, one round/)).toBeInTheDocument();
    expect(screen.queryByText('Edited')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Suggested routine' }),
    ).not.toBeInTheDocument();
  });

  it('scales the routine with the session length', async () => {
    await onboard();
    await updateProfile({ stretchMinutes: 20 });
    renderAt();
    await screen.findByRole('heading', { name: 'Front of hips & quads' });
    expect(rowCount()).toBe(5);
  });

  it('starts the session for the shown region', async () => {
    await onboard();
    renderAt();
    await screen.findByRole('heading', { name: 'Front of hips & quads' });
    fireEvent.click(radio('Hamstrings & calves'));
    fireEvent.click(await screen.findByRole('button', { name: 'Start session' }));
    expect(await screen.findByText(/Step 1 of \d+/)).toBeInTheDocument();
    expect(screen.getByText('Warm-up')).toBeInTheDocument();
  });

  it('starts the quick routine', async () => {
    await onboard();
    await saveSettings({ stretchWarmupSec: 0 });
    renderAt();
    fireEvent.click(await screen.findByRole('radio', { name: 'Quick full body' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Start session' }));
    expect(await screen.findByText('Quick full body')).toBeInTheDocument();
  });
});

describe('edited routines', () => {
  const rows = [{ id: 'quad', secs: 20, rest: 0, rounds: 1, sides: ['Both'] }];

  it('shows the Edited badge, then restores the suggested routine after a confirm', async () => {
    await onboard();
    await saveManualRoutine(0, rows);
    renderAt();
    await screen.findByText('Edited');
    expect(rowCount()).toBe(1);

    fireEvent.click(button('Suggested routine'));
    const dialog = await screen.findByRole('dialog', {
      name: 'Use the suggested routine?',
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await db.stretchRoutines.get(0)).toBeDefined();

    fireEvent.click(button('Suggested routine'));
    const again = await screen.findByRole('dialog', {
      name: 'Use the suggested routine?',
    });
    fireEvent.click(within(again).getByRole('button', { name: 'Use suggested routine' }));
    await waitFor(() => expect(screen.queryByText('Edited')).not.toBeInTheDocument());
    expect(rowCount()).toBe(4);
    expect(await db.stretchRoutines.get(0)).toBeUndefined();
  });

  it('warns when the routine is longer than 20 minutes', async () => {
    await onboard();
    await saveManualRoutine(0, [
      { id: 'quad', secs: 600, rest: 0, rounds: 2, sides: ['Both'] },
    ]);
    renderAt();
    expect(await screen.findByText(/longer than 20 minutes/)).toBeInTheDocument();
  });

  it('does not warn for a normal routine', async () => {
    await onboard();
    renderAt();
    await screen.findByRole('heading', { name: 'Front of hips & quads' });
    expect(screen.queryByText(/longer than 20 minutes/)).not.toBeInTheDocument();
  });

  it('names stretches and shows hold, rounds and sides for each row', async () => {
    await onboard();
    await saveManualRoutine(0, [
      { id: 'ham', secs: 40, rest: 0, rounds: 3, sides: ['Left', 'Right'] },
    ]);
    renderAt();
    const list = await screen.findByRole('list', { name: 'Routine' });
    expect(within(list).getByText(SEED_LOOKUP.ham.name)).toBeInTheDocument();
    expect(within(list).getByText('40 s · 3 rounds · Left / Right')).toBeInTheDocument();
  });
});

describe('feedback changes next week', () => {
  it('shows the lower band for the same region one week later, not the same week', async () => {
    await onboard();
    await updateProfile({ bands: [1, 1, 1, 1, 1, 1, 1] });
    // The first week started 8 days ago, so today is week 2.
    await setMeta({ stretchStartDate: addDays(todayISO(), -8) });
    await saveFeedback({
      week: 1,
      region: 0,
      rating: 'hard',
      pain: false,
      date: addDays(todayISO(), -2),
    });
    renderAt();
    await screen.findByRole('heading', { name: 'Front of hips & quads' });
    // Week 1 feedback "hard" lowered the band from Intermediate to Beginner for week 2.
    expect(screen.getByText(/Beginner · Week 2/)).toBeInTheDocument();
    // Another region is not affected.
    fireEvent.click(radio('Hamstrings & calves'));
    expect(await screen.findByText(/Intermediate · Week 2/)).toBeInTheDocument();
  });

  it('keeps the band unchanged during the week the feedback was given', async () => {
    await onboard();
    await updateProfile({ bands: [1, 1, 1, 1, 1, 1, 1] });
    await saveFeedback({
      week: 1,
      region: 0,
      rating: 'hard',
      pain: false,
      date: todayISO(),
    });
    renderAt();
    await screen.findByRole('heading', { name: 'Front of hips & quads' });
    expect(screen.getByText(/Intermediate · Week 1/)).toBeInTheDocument();
  });

  it('raises the band after "easy" and after several easy weeks stops at the top', async () => {
    await onboard();
    await updateProfile({ bands: [2, 2, 2, 2, 2, 2, 2] });
    await setMeta({ stretchStartDate: addDays(todayISO(), -21) }); // week 4
    for (const week of [1, 2, 3]) {
      await saveFeedback({
        week,
        region: 0,
        rating: 'easy',
        pain: false,
        date: todayISO(),
      });
    }
    renderAt();
    await screen.findByRole('heading', { name: 'Front of hips & quads' });
    expect(screen.getByText(/Athlete \/ very flexible · Week 4/)).toBeInTheDocument();
  });
});
