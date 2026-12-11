import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../../App';
import { db } from '../../data/db';
import { completeOnboarding } from '../../data/onboarding';
import { seedStretches } from '../../data/seed';
import { recordSession } from '../../data/stretch';
import { todayISO } from '../../domain/dates';
import { defaultDraft } from '../../domain/onboarding';
import { stretchSessionLabel } from './plan';

function renderAt(path = '/stretch') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

async function liftToday(exerciseIds: string[], status: 'done' | 'active' = 'done') {
  await db.liftSessions.put({
    id: 'lift-1',
    date: todayISO(),
    location: 'gym',
    focus: 'legs',
    startedAt: new Date().toISOString(),
    endedAt: new Date().toISOString(),
    status,
    exercises: exerciseIds.map((exerciseId) => ({ exerciseId })),
  });
}

const routineNames = () =>
  within(screen.getByRole('list', { name: 'Routine' }))
    .getAllByRole('listitem')
    .map((li) => li.textContent ?? '');

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  await completeOnboarding(defaultDraft());
});

describe('paired stretch', () => {
  it('shows the regular suggestion when there was no lift today', async () => {
    renderAt();
    expect(
      await screen.findByRole('heading', { name: 'Front of hips & quads' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: 'Match today’s lift' })).not.toBeInTheDocument();
  });

  it('matches a leg day, then swaps to the regular routine', async () => {
    await liftToday(['squat', 'leg_extension']);
    renderAt();
    expect(
      await screen.findByRole('heading', { name: 'Matched to today’s lift' }),
    ).toBeInTheDocument();
    // A leg day gives lower-body stretches only. Longest name wins, so "Butterfly hip hinge" is not "Butterfly".
    const legs = ['quads', 'hamstrings', 'glutes', 'adductors', 'calves'];
    const shown = routineNames().map((t) =>
      seedStretches()
        .filter((x) => t.startsWith(x.name))
        .sort((p, q) => q.name.length - p.name.length)[0],
    );
    expect(shown.length).toBeGreaterThan(0);
    for (const x of shown) expect(x?.muscles.some((m) => legs.includes(m)), x?.id).toBe(true);
    expect(screen.getByRole('radio', { name: 'Match today’s lift' })).toHaveAttribute(
      'aria-checked',
      'true',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Use regular routine' }));
    expect(
      await screen.findByRole('heading', { name: 'Front of hips & quads' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Use regular routine' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: 'Match today’s lift' }));
    expect(
      await screen.findByRole('heading', { name: 'Matched to today’s lift' }),
    ).toBeInTheDocument();
  });

  it('waits for the lift to finish', async () => {
    await liftToday(['squat'], 'active');
    renderAt();
    expect(
      await screen.findByRole('heading', { name: 'Front of hips & quads' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: 'Match today’s lift' })).not.toBeInTheDocument();
  });

  it('uses the regular routine when no stretch matches the lifted muscles', async () => {
    await liftToday(['forearm_unknown_id']);
    renderAt();
    expect(
      await screen.findByRole('heading', { name: 'Front of hips & quads' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: 'Match today’s lift' })).not.toBeInTheDocument();
  });

  it('records a paired session without moving the rotation', async () => {
    const row = await recordSession({
      date: todayISO(),
      region: 0,
      quick: true,
      paired: true,
      rows: [],
      durationSec: 600,
    });
    expect(row.paired).toBe(true);
    expect(stretchSessionLabel(row)).toBe('Matched to lift');
  });
});

describe('week rebalance', () => {
  it('moves a stretch-only day past regions a paired cool-down already covered', async () => {
    // A paired session this week worked a hip stretch (region 0) and a hamstring stretch (region 1).
    await recordSession({
      date: todayISO(),
      region: 0,
      quick: true,
      paired: true,
      rows: [
        { id: 'lunge', secs: 30, rest: 0, rounds: 2, sides: ['Left', 'Right'] },
        { id: 'ham', secs: 30, rest: 0, rounds: 2, sides: ['Left', 'Right'] },
      ],
      durationSec: 600,
    });
    renderAt();
    expect(
      await screen.findByRole('heading', { name: 'Shoulders, chest & arms' }),
    ).toBeInTheDocument();
  });
});
