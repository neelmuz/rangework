import { act, render, screen } from '@testing-library/react';
import { ErrorBoundary } from './ErrorBoundary';
import { Loading } from './Loading';

describe('Loading', () => {
  afterEach(() => vi.useRealTimers());

  it('stays blank for 300 ms, then says Loading', () => {
    vi.useFakeTimers();
    const { container } = render(<Loading />);
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(screen.queryByText('Loading')).toBeNull();
    act(() => void vi.advanceTimersByTime(299));
    expect(screen.queryByText('Loading')).toBeNull();
    act(() => void vi.advanceTimersByTime(2));
    expect(screen.getByText('Loading')).toBeInTheDocument();
  });
});

describe('ErrorBoundary', () => {
  function Boom(): never {
    throw new Error('boom');
  }

  it('shows a recovery message instead of a blank screen', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    render(
      <ErrorBoundary>
        <Boom />
      </ErrorBoundary>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong');
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back up in Settings' })).toHaveAttribute(
      'href',
      '#/settings/data',
    );
    spy.mockRestore();
  });

  it('renders children when nothing fails', () => {
    render(
      <ErrorBoundary>
        <p>fine</p>
      </ErrorBoundary>,
    );
    expect(screen.getByText('fine')).toBeInTheDocument();
  });
});
