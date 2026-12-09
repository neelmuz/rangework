import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useToday } from './useToday';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 1, 4, 23, 50, 0));
});
afterEach(() => vi.useRealTimers());

it('moves to the next day at midnight', () => {
  const { result } = renderHook(() => useToday());
  expect(result.current).toBe('2026-02-04');
  act(() => {
    vi.advanceTimersByTime(11 * 60 * 1000);
  });
  expect(result.current).toBe('2026-02-05');
});

it('refreshes when the tab becomes visible again', () => {
  const { result } = renderHook(() => useToday());
  vi.setSystemTime(new Date(2026, 1, 6, 8, 0, 0));
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect(result.current).toBe('2026-02-06');
});
