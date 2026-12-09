import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppShell } from '../App';

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppShell />
    </MemoryRouter>,
  );
}

describe('tab bar', () => {
  it('renders the five tabs', () => {
    renderAt('/today');
    const nav = screen.getByRole('navigation', { name: 'Main' });
    const names = Array.from(nav.querySelectorAll('a')).map((a) => a.textContent);
    expect(names).toEqual(['Today', 'Stretch', 'Lift', 'Progress', 'Settings']);
  });

  it('marks the current tab', () => {
    renderAt('/lift');
    expect(screen.getByRole('link', { name: 'Lift' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('link', { name: 'Today' })).not.toHaveAttribute(
      'aria-current',
    );
  });

  it('redirects unknown paths to Today', () => {
    renderAt('/nowhere');
    expect(screen.getByRole('link', { name: 'Today' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });
});
