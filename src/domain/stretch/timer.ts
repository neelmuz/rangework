// A timer that stores a deadline instead of counting ticks. If the tab is hidden and the
// browser slows its timers, the next tick still reads the true time left.

/** Whole seconds left, rounded up, never below 0. */
export function remainingSeconds(deadlineMs: number, nowMs: number): number {
  return Math.max(0, Math.ceil((deadlineMs - nowMs) / 1000));
}

/** The deadline for a timer that has `remaining` seconds left at `nowMs`. */
export function deadlineFor(nowMs: number, remaining: number): number {
  return nowMs + remaining * 1000;
}
