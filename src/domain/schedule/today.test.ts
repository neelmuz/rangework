import { DEFAULT_PROGRAM } from '../../config/program';
import { backupDue, checkInDue, pickBanner } from '../banners';
import { buildWeekRow, dayStatus, effectiveTarget, phaseLabel, weekStrip } from './today';

const MON = '2026-02-02';
const WED = '2026-02-04';

describe('effectiveTarget', () => {
  it.each([
    [undefined, 3, 3],
    [2, 3, 2],
    [0, 3, 0],
  ])('override %s default %s gives %s', (o, d, want) => {
    expect(effectiveTarget(o, d)).toBe(want);
  });
});

describe('buildWeekRow', () => {
  const base = {
    weekStart: 'monday' as const,
    today: WED,
    lift: { target: 3, preferredDays: [], doneDates: [MON] },
    stretch: { target: 0, preferredDays: [], doneDates: [] },
    previous: [],
  };
  it('plans the remaining sessions on future days only', () => {
    const row = buildWeekRow(base);
    expect(row.weekStart).toBe(MON);
    expect(row.days.filter((d) => d.track === 'lift')).toHaveLength(2);
    expect(row.days.every((d) => d.date >= WED)).toBe(true);
  });
  it('plans one fewer day when the target drops from 3 to 2', () => {
    const row = buildWeekRow({
      ...base,
      lift: { ...base.lift, target: 2 },
      liftOverride: 2,
    });
    expect(row.days.filter((d) => d.track === 'lift')).toHaveLength(1);
    expect(row.liftTarget).toBe(2);
  });
  it('keeps no override fields when there are none', () => {
    const row = buildWeekRow(base);
    expect('liftTarget' in row).toBe(false);
    expect('stretchTarget' in row).toBe(false);
  });
});

describe('weekStrip', () => {
  const planned = [{ date: '2026-02-06', track: 'lift' as const }];
  it('has seven days starting on the week start, with done over planned', () => {
    const s = weekStrip({
      weekStart: 'monday',
      today: WED,
      planned,
      liftDates: [MON],
      stretchDates: [WED],
    });
    expect(s).toHaveLength(7);
    expect(s[0]).toMatchObject({ label: 'Mon', lift: 'done', stretch: null });
    expect(s[2]).toMatchObject({ isToday: true, stretch: 'done' });
    expect(s[4]).toMatchObject({ label: 'Fri', lift: 'planned' });
  });
  it('starts on Sunday when asked', () => {
    const s = weekStrip({
      weekStart: 'sunday',
      today: WED,
      planned: [],
      liftDates: [],
      stretchDates: [],
    });
    expect(s.map((d) => d.label)).toEqual([
      'Sun',
      'Mon',
      'Tue',
      'Wed',
      'Thu',
      'Fri',
      'Sat',
    ]);
    expect(s[0].date).toBe('2026-02-01');
  });
});

describe('dayStatus', () => {
  const planned = [{ date: WED, track: 'lift' as const }];
  it('is done, start or rest', () => {
    expect(dayStatus({ today: WED, track: 'lift', planned, doneDates: [WED] })).toBe(
      'done',
    );
    expect(dayStatus({ today: WED, track: 'lift', planned, doneDates: [] })).toBe(
      'start',
    );
    expect(dayStatus({ today: WED, track: 'stretch', planned, doneDates: [] })).toBe(
      'rest',
    );
  });
});

describe('phaseLabel', () => {
  it('names the phase with sets and reps', () => {
    expect(phaseLabel(1, DEFAULT_PROGRAM)).toMatch(/^Phase 1: \d+x\d+$/);
    expect(phaseLabel(99, DEFAULT_PROGRAM)).toMatch(/^Phase 3: /);
  });
});

describe('banners', () => {
  it('backup is due after the set number of days, and never when off', () => {
    expect(backupDue('2026-01-01T10:00:00.000Z', 14, '2026-01-15')).toBe(true);
    expect(backupDue('2026-01-02T10:00:00.000Z', 14, '2026-01-15')).toBe(false);
    expect(backupDue('2025-01-01T10:00:00.000Z', 0, '2026-01-15')).toBe(false);
    expect(backupDue(undefined, 14, '2026-01-15', '2026-01-01')).toBe(true);
    expect(backupDue(undefined, 14, '2026-01-15')).toBe(false);
  });
  it('check-in is due 4 weeks after the last one or the start', () => {
    expect(checkInDue('2026-01-01', undefined, '2026-01-29', 4)).toBe(true);
    expect(checkInDue('2026-01-02', undefined, '2026-01-29', 4)).toBe(false);
    expect(checkInDue(undefined, '2026-01-01', '2026-01-29', 4)).toBe(true);
    expect(checkInDue('2026-01-01', undefined, '2026-01-29', 6)).toBe(false);
    expect(checkInDue('2026-01-01', undefined, '2026-01-29', 0)).toBe(false);
    expect(checkInDue(undefined, undefined, '2026-01-29', 4)).toBe(false);
  });
  it('shows one banner: update, then backup, then check-in', () => {
    const all = { updateReady: true, backupDue: true, checkInDue: true };
    expect(pickBanner(all)).toBe('update');
    expect(pickBanner({ ...all, updateReady: false })).toBe('backup');
    expect(pickBanner({ ...all, updateReady: false, backupDue: false })).toBe('checkin');
    expect(pickBanner({ updateReady: false, backupDue: false, checkInDue: false })).toBe(
      null,
    );
  });
});
