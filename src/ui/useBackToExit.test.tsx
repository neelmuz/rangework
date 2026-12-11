import { act, renderHook } from '@testing-library/react';
import { EXIT_WINDOW_MS, useBackToExit } from './useBackToExit';

const pop = (state: unknown) =>
  act(() => {
    window.dispatchEvent(new PopStateEvent('popstate', { state }));
  });

describe('back twice to exit', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    sessionStorage.clear();
    vi.spyOn(window.history, 'forward').mockImplementation(() => undefined);
    vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('does nothing when it is off', () => {
    const { result } = renderHook(() => useBackToExit({ enabled: false }));
    pop({ base: true });
    expect(result.current).toBe(false);
    expect(window.history.forward).not.toHaveBeenCalled();
  });

  it('puts one base entry under the app, once per tab', () => {
    const push = vi.spyOn(window.history, 'pushState');
    renderHook(() => useBackToExit({ enabled: true }));
    expect(push).toHaveBeenCalledTimes(1);
    renderHook(() => useBackToExit({ enabled: true }));
    expect(push).toHaveBeenCalledTimes(1);
  });

  it('shows a notice and stays on the first back, then clears it', () => {
    const { result } = renderHook(() => useBackToExit({ enabled: true }));
    pop({ base: true });
    expect(result.current).toBe(true);
    expect(window.history.forward).toHaveBeenCalledTimes(1);
    expect(window.history.back).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(EXIT_WINDOW_MS + 10);
    });
    expect(result.current).toBe(false);
  });

  it('leaves on a second back inside the window', () => {
    renderHook(() => useBackToExit({ enabled: true }));
    pop({ base: true });
    act(() => {
      vi.advanceTimersByTime(800);
    });
    pop({ base: true });
    expect(window.history.back).toHaveBeenCalledTimes(1);
    expect(window.history.forward).toHaveBeenCalledTimes(1);
  });

  it('asks again when the second back comes too late', () => {
    renderHook(() => useBackToExit({ enabled: true }));
    pop({ base: true });
    act(() => {
      vi.advanceTimersByTime(EXIT_WINDOW_MS + 10);
    });
    pop({ base: true });
    expect(window.history.back).not.toHaveBeenCalled();
    expect(window.history.forward).toHaveBeenCalledTimes(2);
  });

  it('ignores back moves inside the app', () => {
    const { result } = renderHook(() => useBackToExit({ enabled: true }));
    pop({ usr: null, key: 'abc' });
    pop(null);
    expect(result.current).toBe(false);
    expect(window.history.forward).not.toHaveBeenCalled();
  });
});
