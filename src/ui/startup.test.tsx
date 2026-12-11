import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import { Loading, SLOW_MS } from './Loading';
import {
  formatMarks,
  getMarks,
  loadStartup,
  mark,
  markOnce,
  saveStartup,
} from '../lib/diag';

beforeEach(() => {
  window.__rw = { marks: [] };
  localStorage.clear();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('startup marks', () => {
  it('records marks in order with the time', () => {
    mark('a');
    mark('b');
    expect(getMarks().map((m) => m.name)).toEqual(['a', 'b']);
    expect(formatMarks(getMarks())[0]).toMatch(/^a: \d+ ms$/);
  });

  it('markOnce records a name only once', () => {
    markOnce('x');
    markOnce('x');
    expect(getMarks()).toHaveLength(1);
  });

  it('keeps the last startup and reads it back', () => {
    expect(loadStartup()).toBeNull();
    mark('a');
    saveStartup(new Date('2026-02-04T12:00:00Z'));
    const saved = loadStartup();
    expect(saved?.at).toBe('2026-02-04T12:00:00.000Z');
    expect(saved?.marks.map((m) => m.name)).toEqual(['a']);
  });

  it('returns null when the saved value is not valid JSON', () => {
    localStorage.setItem('rangework-startup', '{oops');
    expect(loadStartup()).toBeNull();
  });
});

describe('Loading', () => {
  it('shows nothing at first, then Loading, then the startup details when it is slow', () => {
    vi.useFakeTimers();
    mark('db-open-start');
    render(<Loading />);
    expect(screen.queryByText('Loading')).toBeNull();
    act(() => void vi.advanceTimersByTime(300));
    expect(screen.getByText('Loading')).toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(SLOW_MS));
    expect(screen.getByRole('heading', { name: 'Still loading' })).toBeInTheDocument();
    expect(screen.getByText(/^db-open-start: \d+ ms$/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copy details' })).toBeInTheDocument();
  });
});
