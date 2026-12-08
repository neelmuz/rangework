// The one date module. Calendar days are local `YYYY-MM-DD` strings.
// Day math runs through Date.UTC so a DST change can never shift a date.

export type WeekStart = 'monday' | 'sunday';

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

function pad(n: number, width = 2): string {
  return String(n).padStart(width, '0');
}

/** Local calendar date of a Date object. */
export function toISODate(d: Date): string {
  return `${pad(d.getFullYear(), 4)}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayISO(now: Date = new Date()): string {
  return toISODate(now);
}

export function isISODate(s: string): boolean {
  const m = ISO.exec(s);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d;
}

function toUTC(iso: string): number {
  if (!isISODate(iso)) throw new Error(`Invalid date: ${iso}`);
  const m = ISO.exec(iso)!;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function fromUTC(ms: number): string {
  const d = new Date(ms);
  return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function addDays(iso: string, n: number): string {
  return fromUTC(toUTC(iso) + n * MS_PER_DAY);
}

/** Whole days from a to b. Positive when b is later. */
export function daysBetween(a: string, b: string): number {
  return Math.round((toUTC(b) - toUTC(a)) / MS_PER_DAY);
}

/** Position of the date in its week, 0 to 6, counting from the week start. */
export function weekdayIndex(iso: string, weekStart: WeekStart = 'monday'): number {
  const sundayBased = new Date(toUTC(iso)).getUTCDay();
  return weekStart === 'sunday' ? sundayBased : (sundayBased + 6) % 7;
}

export function weekStartOf(iso: string, weekStart: WeekStart = 'monday'): string {
  return addDays(iso, -weekdayIndex(iso, weekStart));
}

/**
 * 1-based program week. The start date is day 1 of week 1. Returns 0 before the start.
 * Weeks count in blocks of 7 days from the start date, as the legacy app did.
 */
export function weekIndex(startIso: string, iso: string): number {
  const days = daysBetween(startIso, iso);
  if (days < 0) return 0;
  return Math.floor(days / 7) + 1;
}

/** Weekday names, Monday first. Preferred lift days are stored as positions in this list. */
export const WEEKDAY_NAMES = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

/** Weekday positions (0 is Monday) in display order for the chosen week start. */
export function weekdayOrder(weekStart: WeekStart = 'monday'): number[] {
  return weekStart === 'sunday' ? [6, 0, 1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5, 6];
}

/**
 * 1-based week counted in calendar weeks (from the week start day), where week 1 is the
 * week that holds `startIso`. Returns 0 before that week. The strength program uses this:
 * its week 1 is the calendar week of the first logged lift session.
 */
export function calendarWeekIndex(
  startIso: string,
  iso: string,
  weekStart: WeekStart = 'monday',
): number {
  const days = daysBetween(weekStartOf(startIso, weekStart), weekStartOf(iso, weekStart));
  return days < 0 ? 0 : Math.floor(days / 7) + 1;
}

/** True when both dates fall in the same calendar week. */
export function sameCalendarWeek(
  a: string,
  b: string,
  weekStart: WeekStart = 'monday',
): boolean {
  return weekStartOf(a, weekStart) === weekStartOf(b, weekStart);
}
