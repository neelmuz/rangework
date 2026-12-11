/**
 * Startup timings. An inline script in index.html creates `window.__rw` before the bundle
 * loads, so the first mark already includes the time the page took to get this far. Times are
 * milliseconds since the page began loading (`performance.now()`).
 */
export interface Mark {
  name: string;
  at: number;
}

interface Rw {
  marks: Mark[];
}

declare global {
  interface Window {
    __rw?: Rw;
  }
}

const store = (): Rw => (window.__rw ??= { marks: [] });

export function mark(name: string): void {
  store().marks.push({ name, at: Math.round(performance.now()) });
}

/** Records the mark the first time only. */
export function markOnce(name: string): void {
  if (!store().marks.some((m) => m.name === name)) mark(name);
}

export const getMarks = (): Mark[] => [...store().marks];

export const formatMarks = (marks: readonly Mark[]): string[] =>
  marks.map((m) => `${m.name}: ${m.at} ms`);

const KEY = 'rangework-startup';

/** Keeps the timeline of this start, so Settings can show it later. */
export function saveStartup(now: Date = new Date()): void {
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify({ at: now.toISOString(), marks: getMarks() }),
    );
  } catch {
    // Storage may be unavailable. The timeline is only a convenience.
  }
}

export function loadStartup(): { at: string; marks: Mark[] } | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as { at: string; marks: Mark[] }) : null;
  } catch {
    return null;
  }
}

/** One database operation that took long enough to matter. */
export interface SlowOp {
  op: string;
  table: string;
  ms: number;
  at: number;
}

const SLOW_OP_MS = 50;
const MAX_SLOW = 50;
const slow: SlowOp[] = [];
let opCount = 0;
let opMax = 0;

/** Called by the database layer after each operation. Only slow ones are kept. */
export function recordOp(op: string, table: string, ms: number): void {
  opCount += 1;
  if (ms > opMax) opMax = Math.round(ms);
  if (ms < SLOW_OP_MS) return;
  slow.push({ op, table, ms: Math.round(ms), at: Math.round(performance.now()) });
  if (slow.length > MAX_SLOW) slow.shift();
}

export const getOpStats = () => ({
  count: opCount,
  maxMs: opMax,
  slow: [...slow],
});

export const formatOps = (): string[] => {
  const s = getOpStats();
  return [
    `Database operations: ${s.count}, slowest ${s.maxMs} ms`,
    ...s.slow.map((o) => `Slow ${o.op} on ${o.table}: ${o.ms} ms at ${o.at} ms`),
  ];
};

/** For tests. */
export function resetOps(): void {
  slow.length = 0;
  opCount = 0;
  opMax = 0;
}
