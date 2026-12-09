import { daysBetween } from '../../domain/dates';

/** A step of 1, 2, 2.5, 5 or 10 times a power of ten, at least `raw`. */
function niceStep(raw: number): number {
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const f = raw / pow;
  const m = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return m * pow;
}

/** Gridline values that cover [min, max] with round numbers. At least two. */
export function niceTicks(min: number, max: number, count = 3): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [0, 1];
  const lo0 = min === max ? min - Math.max(1, Math.abs(min) * 0.1) : min;
  const hi0 = min === max ? max + Math.max(1, Math.abs(max) * 0.1) : max;
  const step = niceStep((hi0 - lo0) / Math.max(1, count - 1));
  const lo = Math.floor(lo0 / step + 1e-9) * step;
  const hi = Math.ceil(hi0 / step - 1e-9) * step;
  const out: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) out.push(Math.round(v * 1e6) / 1e6);
  return out;
}

/** Maps a date to 0..1 across the first and last date. One point sits in the middle. */
export function dateScale(dates: readonly string[]): (iso: string) => number {
  const first = dates[0];
  const span = dates.length > 1 ? daysBetween(first, dates[dates.length - 1]) : 0;
  return (iso) => (span === 0 ? 0.5 : daysBetween(first, iso) / span);
}

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/** "Feb 9" for 2026-02-09. */
export function shortDate(iso: string): string {
  const [, m, d] = iso.split('-').map(Number);
  return `${MONTHS[m - 1]} ${d}`;
}

/** A round number for display: no trailing zeros, at most one decimal. */
export function trimNumber(v: number): string {
  return String(Math.round(v * 10) / 10);
}
