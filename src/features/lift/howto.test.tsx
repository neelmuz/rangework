import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../../App';
import { db } from '../../data/db';
import { STRENGTH_EXERCISES } from '../../data/seed';
import { beginSession, onboard } from '../../test/liftHelpers';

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
});

describe('exercise library', () => {
  it('lists every exercise, filters by search, and opens a picture with cues', async () => {
    renderAt('/lift/library');
    const list = await screen.findByRole('list', { name: 'Exercises' });
    await waitFor(() =>
      expect(within(list).getAllByRole('listitem')).toHaveLength(STRENGTH_EXERCISES.length),
    );
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search exercises' }), {
      target: { value: 'chest press' },
    });
    const first = within(list).getAllByRole('button')[0]!;
    expect(first).toHaveTextContent(/chest press/i);
    fireEvent.click(first);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('img', { name: /start and finish positions/ })).toBeInTheDocument();
    expect(within(dialog).getByText(/^Works: /)).toBeInTheDocument();
    expect(within(dialog).getByRole('checkbox', { name: /Injury: can’t do this/ })).toBeInTheDocument();
  });

  it('says so when nothing matches', async () => {
    renderAt('/lift/library');
    fireEvent.change(await screen.findByRole('searchbox'), { target: { value: 'zzzz' } });
    expect(await screen.findByText('No exercises match that search.')).toBeInTheDocument();
  });
});

describe('How to buttons', () => {
  it('open and close the picture on the lift start list', async () => {
    renderAt('/lift');
    const button = await screen.findByRole('button', { name: 'How to: Chest press' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(button);
    expect(await screen.findByRole('img', { name: 'Chest press: start and finish positions' })).toBeInTheDocument();
    expect(button).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(button);
    await waitFor(() =>
      expect(screen.queryByRole('img', { name: /start and finish positions/ })).not.toBeInTheDocument(),
    );
  });

  it('are on each card of a running session', async () => {
    const session = await beginSession({ ids: ['chest_press'] });
    renderAt(`/lift/session/${session.id}`);
    const card = await screen.findByRole('region', { name: 'Chest press' });
    fireEvent.click(within(card).getByRole('button', { name: 'How to: Chest press' }));
    expect(await within(card).findByRole('img', { name: /start and finish positions/ })).toBeInTheDocument();
  });

  it('are on the rows of the add sheet', async () => {
    renderAt('/lift');
    fireEvent.click(await screen.findByRole('button', { name: 'Add an exercise' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add an exercise' });
    fireEvent.click(within(dialog).getAllByRole('button', { name: /^How to: / })[0]!);
    expect(await within(dialog).findByRole('img', { name: /start and finish positions/ })).toBeInTheDocument();
  });
});
