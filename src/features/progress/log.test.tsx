import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../../App';
import { db } from '../../data/db';
import { setExerciseLoad } from '../../data/lift';
import { setMeta } from '../../data/repos';
import { recordSession } from '../../data/stretch';
import { beginSession, completeSession, onboard } from '../../test/liftHelpers';

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  await onboard();
  await setMeta({ lastBackupAt: new Date().toISOString() });
});

async function lift(date: string, load = 100) {
  const s = await beginSession({ ids: ['chest_press'], today: date });
  await setExerciseLoad(s.id, 'chest_press', load);
  await completeSession(s.id, { chest_press: 'solid' });
  return s;
}

describe('Progress log', () => {
  it('says so when nothing is logged', async () => {
    renderAt('/progress?s=log');
    expect(await screen.findByText(/No sessions logged yet/)).toBeInTheDocument();
  });

  it('lists lift and stretch sessions, newest first, and opens a lift summary', async () => {
    const a = await lift('2026-01-05');
    await lift('2026-02-09');
    await recordSession({
      date: '2026-02-10',
      region: 0,
      quick: false,
      rows: [],
      durationSec: 600,
    });
    renderAt('/progress?s=log');
    const links = await screen.findAllByRole('link', { name: /Lift: / });
    expect(links).toHaveLength(2);
    const stretch = screen.getByRole('button', { name: /Stretch: .*10 min/ });
    // Stretch on Feb 10 comes before the lift on Feb 9, and January is last.
    expect(
      stretch.compareDocumentPosition(links[0]) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent),
    ).toEqual([expect.stringMatching(/February/), expect.stringMatching(/January/)]);
    fireEvent.click(links[1]);
    expect(
      await screen.findByRole('heading', { name: 'Session done' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to log' })).toHaveAttribute(
      'href',
      '/progress?s=log',
    );
    expect(a.id).toBeTruthy();
  });

  it('deletes a stretch session after confirming', async () => {
    await recordSession({
      date: '2026-02-10',
      region: 0,
      quick: false,
      rows: [],
      durationSec: 600,
    });
    renderAt('/progress?s=log');
    fireEvent.click(await screen.findByRole('button', { name: /Stretch: / }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete session' }));
    await waitFor(async () => expect(await db.stretchSessions.count()).toBe(0));
    expect(await screen.findByText(/No sessions logged yet/)).toBeInTheDocument();
  });

  it('deletes a lift session from its summary and goes back to the log', async () => {
    const s = await lift('2026-01-05');
    renderAt(`/lift/summary/${s.id}?from=log`);
    fireEvent.click(await screen.findByRole('button', { name: 'Delete session' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete this session?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete session' }));
    await waitFor(async () => expect(await db.liftSessions.get(s.id)).toBeUndefined());
    expect(await screen.findByText(/No sessions logged yet/)).toBeInTheDocument();
  });
});

describe('discarding from the session screen', () => {
  it('deletes the active session and returns to the lift tab', async () => {
    const s = await beginSession({ ids: ['chest_press'], today: '2026-01-05' });
    renderAt(`/lift/session/${s.id}`);
    fireEvent.click(await screen.findByRole('button', { name: 'Discard session' }));
    const dialog = await screen.findByRole('dialog', { name: 'Discard this session?' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Discard session' }));
    await waitFor(async () => expect(await db.liftSessions.get(s.id)).toBeUndefined());
  });
});
