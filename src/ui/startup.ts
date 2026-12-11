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
