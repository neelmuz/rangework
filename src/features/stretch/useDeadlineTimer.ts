import { useCallback, useEffect, useRef, useState } from 'react';
import { deadlineFor, remainingSeconds } from '../../domain/stretch/timer';

const TICK_MS = 200;

/**
 * A countdown that stores its deadline. It ticks every 200 ms and when the tab becomes
 * visible again, so a timer that was throttled in the background catches up at once.
 * `onEnd` runs once when the count reaches 0.
 */
export function useDeadlineTimer(onEnd: () => void, initialSecs = 0) {
  const [remaining, setRemaining] = useState(initialSecs);
  const [running, setRunning] = useState(false);

  const remainingRef = useRef(initialSecs);
  const runningRef = useRef(false);
  const deadlineRef = useRef(0);
  const onEndRef = useRef(onEnd);
  useEffect(() => {
    onEndRef.current = onEnd;
  });

  const set = useCallback((secs: number, isRunning: boolean) => {
    remainingRef.current = secs;
    runningRef.current = isRunning;
    setRemaining(secs);
    setRunning(isRunning);
  }, []);

  /** Sets the time for a new step. Starts counting at once when `autoStart` is true. */
  const load = useCallback(
    (secs: number, autoStart = false) => {
      deadlineRef.current = autoStart ? deadlineFor(Date.now(), secs) : 0;
      set(secs, autoStart && secs > 0);
    },
    [set],
  );

  const tick = useCallback(() => {
    if (!runningRef.current) return;
    const left = remainingSeconds(deadlineRef.current, Date.now());
    remainingRef.current = left;
    setRemaining(left);
    if (left === 0) {
      runningRef.current = false;
      setRunning(false);
      onEndRef.current();
    }
  }, []);

  const start = useCallback(() => {
    if (remainingRef.current <= 0) return;
    deadlineRef.current = deadlineFor(Date.now(), remainingRef.current);
    runningRef.current = true;
    setRunning(true);
  }, []);

  const pause = useCallback(() => {
    if (!runningRef.current) return;
    // Read the clock once more, so the seconds shown are the seconds that really are left.
    const left = remainingSeconds(deadlineRef.current, Date.now());
    if (left === 0) {
      // The time ran out before this tap. End the step as a tick would, with its chime.
      tick();
      return;
    }
    remainingRef.current = left;
    runningRef.current = false;
    setRemaining(left);
    setRunning(false);
  }, [tick]);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(tick, TICK_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [running, tick]);

  return { remaining, running, load, start, pause };
}
