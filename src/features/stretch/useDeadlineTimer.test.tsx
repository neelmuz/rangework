import { act, renderHook } from '@testing-library/react';
import { useDeadlineTimer } from './useDeadlineTimer';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 8, 10, 0, 0));
});

afterEach(() => {
  vi.useRealTimers();
});

const jump = (ms: number) =>
  act(() => {
    vi.setSystemTime(Date.now() + ms);
  });

describe('useDeadlineTimer', () => {
  it('starts with the seconds it is given and does not run', () => {
    const { result } = renderHook(() => useDeadlineTimer(() => {}, 30));
    expect(result.current.remaining).toBe(30);
    expect(result.current.running).toBe(false);
  });

  it('keeps the seconds that were left across a pause', () => {
    const onEnd = vi.fn();
    const { result } = renderHook(() => useDeadlineTimer(onEnd, 30));
    act(() => result.current.start());
    jump(12_000);
    act(() => result.current.pause());
    expect(result.current.remaining).toBe(18);
    expect(result.current.running).toBe(false);
    expect(onEnd).not.toHaveBeenCalled();

    jump(120_000);
    act(() => result.current.start());
    jump(1_000);
    act(() => result.current.pause());
    expect(result.current.remaining).toBe(17);
  });

  it('ends the step, once, when Pause comes after the deadline but before a tick', () => {
    const onEnd = vi.fn();
    const { result } = renderHook(() => useDeadlineTimer(onEnd, 5));
    act(() => result.current.start());
    jump(5_000);
    act(() => result.current.pause());
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(result.current.remaining).toBe(0);
    expect(result.current.running).toBe(false);

    // Another Pause does nothing.
    act(() => result.current.pause());
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it('runs onEnd once when a tick finds the time gone', async () => {
    const onEnd = vi.fn();
    const { result } = renderHook(() => useDeadlineTimer(onEnd, 5));
    act(() => result.current.start());
    jump(60_000);
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(onEnd).toHaveBeenCalledTimes(1);
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(result.current.remaining).toBe(0);
  });

  it('loads a new step and can start it at once', () => {
    const { result } = renderHook(() => useDeadlineTimer(() => {}, 5));
    act(() => result.current.load(40, true));
    expect(result.current.remaining).toBe(40);
    expect(result.current.running).toBe(true);
    act(() => result.current.load(20, false));
    expect(result.current.remaining).toBe(20);
    expect(result.current.running).toBe(false);
  });

  it('ignores Start when there is no time left', () => {
    const { result } = renderHook(() => useDeadlineTimer(() => {}, 0));
    act(() => result.current.start());
    expect(result.current.running).toBe(false);
  });
});
