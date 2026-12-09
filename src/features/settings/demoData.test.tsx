import { render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { DemoData } from './DemoData';

afterEach(() => vi.unstubAllEnvs());

describe('DemoData', () => {
  it('shows the button in development', () => {
    vi.stubEnv('DEV', true);
    render(<DemoData />);
    expect(screen.getByRole('button', { name: 'Load demo data' })).toBeInTheDocument();
  });
  it('renders nothing in a production build', () => {
    vi.stubEnv('DEV', false);
    const { container } = render(<DemoData />);
    expect(container).toBeEmptyDOMElement();
  });
});
