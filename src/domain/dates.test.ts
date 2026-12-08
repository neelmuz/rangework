import {
  WEEKDAY_NAMES,
  calendarWeekIndex,
  sameCalendarWeek,
  weekdayOrder,
  addDays,
  daysBetween,
  isISODate,
  toISODate,
  weekIndex,
  weekStartOf,
  weekdayIndex,
} from './dates';

describe('timezone', () => {
  it('runs in a zone that has DST', () => {
    // The 2026 US spring-forward day has 23 hours in New York.
    const start = new Date(2026, 2, 8, 0, 0).getTime();
    const end = new Date(2026, 2, 9, 0, 0).getTime();
    expect((end - start) / 3_600_000).toBe(23);
  });
});

describe('addDays and daysBetween', () => {
  it('crosses spring-forward DST without losing a day', () => {
    expect(addDays('2026-03-07', 1)).toBe('2026-03-08');
    expect(addDays('2026-03-08', 1)).toBe('2026-03-09');
    expect(daysBetween('2026-03-07', '2026-03-10')).toBe(3);
  });

  it('crosses fall-back DST without gaining a day', () => {
    expect(addDays('2026-10-31', 2)).toBe('2026-11-02');
    expect(daysBetween('2026-10-31', '2026-11-02')).toBe(2);
  });

  it('crosses a year boundary', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
    expect(daysBetween('2026-12-25', '2027-01-08')).toBe(14);
  });

  it('handles a leap day', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2028-02-29', 1)).toBe('2028-03-01');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
  });

  it('is negative when the second date is earlier', () => {
    expect(daysBetween('2026-03-10', '2026-03-07')).toBe(-3);
  });

  it('rejects bad dates', () => {
    expect(isISODate('2026-02-30')).toBe(false);
    expect(isISODate('2026-2-3')).toBe(false);
    expect(() => addDays('2026-13-01', 1)).toThrow('Invalid date');
  });
});

describe('toISODate', () => {
  it('uses the local calendar day, including just after midnight on a DST day', () => {
    expect(toISODate(new Date(2026, 2, 8, 0, 30))).toBe('2026-03-08');
    expect(toISODate(new Date(2026, 10, 1, 23, 59))).toBe('2026-11-01');
    expect(toISODate(new Date(2027, 0, 1, 0, 0))).toBe('2027-01-01');
  });
});

describe('week helpers', () => {
  it('numbers weekdays from the week start', () => {
    // 2026-12-07 is a Monday.
    expect(weekdayIndex('2026-12-07', 'monday')).toBe(0);
    expect(weekdayIndex('2026-12-13', 'monday')).toBe(6);
    expect(weekdayIndex('2026-12-13', 'sunday')).toBe(0);
    expect(weekdayIndex('2026-12-07', 'sunday')).toBe(1);
  });

  it('finds the week start across a year boundary', () => {
    // 2027-01-01 is a Friday.
    expect(weekStartOf('2027-01-01', 'monday')).toBe('2026-12-28');
    expect(weekStartOf('2027-01-01', 'sunday')).toBe('2026-12-27');
    expect(weekStartOf('2026-12-28', 'monday')).toBe('2026-12-28');
  });

  it('finds the week start across DST', () => {
    // 2026-03-08 is a Sunday.
    expect(weekStartOf('2026-03-08', 'monday')).toBe('2026-03-02');
    expect(weekStartOf('2026-03-08', 'sunday')).toBe('2026-03-08');
  });

  it('counts program weeks from the start date', () => {
    expect(weekIndex('2026-03-02', '2026-03-02')).toBe(1);
    expect(weekIndex('2026-03-02', '2026-03-08')).toBe(1);
    expect(weekIndex('2026-03-02', '2026-03-09')).toBe(2);
    expect(weekIndex('2026-03-02', '2026-03-15')).toBe(2);
    expect(weekIndex('2026-03-02', '2026-03-16')).toBe(3);
    expect(weekIndex('2026-03-02', '2026-03-01')).toBe(0);
  });

  it('counts program weeks across DST and the new year', () => {
    expect(weekIndex('2026-03-01', '2026-03-15')).toBe(3);
    expect(weekIndex('2026-03-01', '2026-03-14')).toBe(2);
    expect(weekIndex('2026-12-28', '2027-01-04')).toBe(2);
    expect(weekIndex('2026-12-28', '2027-01-03')).toBe(1);
  });
});

describe('weekday order', () => {
  it('lists Monday first or Sunday first', () => {
    expect(weekdayOrder('monday')).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(weekdayOrder('sunday')).toEqual([6, 0, 1, 2, 3, 4, 5]);
    expect(WEEKDAY_NAMES[weekdayOrder('sunday')[0]]).toBe('Sunday');
    expect(WEEKDAY_NAMES[0]).toBe('Monday');
  });
});

describe('calendarWeekIndex', () => {
  it('counts calendar weeks, with week 1 holding the start date', () => {
    // 2026-01-07 is a Wednesday. Its Monday week runs 01-05 to 01-11.
    expect(calendarWeekIndex('2026-01-07', '2026-01-07')).toBe(1);
    expect(calendarWeekIndex('2026-01-07', '2026-01-05')).toBe(1);
    expect(calendarWeekIndex('2026-01-07', '2026-01-11')).toBe(1);
    expect(calendarWeekIndex('2026-01-07', '2026-01-12')).toBe(2);
    expect(calendarWeekIndex('2026-01-07', '2026-02-16')).toBe(7);
  });

  it('returns 0 before the week of the start date', () => {
    expect(calendarWeekIndex('2026-01-07', '2026-01-04')).toBe(0);
    expect(calendarWeekIndex('2026-01-07', '2025-12-01')).toBe(0);
  });

  it('follows a Sunday week start', () => {
    // Sunday weeks: 01-04 to 01-10, then 01-11 to 01-17.
    expect(calendarWeekIndex('2026-01-07', '2026-01-04', 'sunday')).toBe(1);
    expect(calendarWeekIndex('2026-01-07', '2026-01-10', 'sunday')).toBe(1);
    expect(calendarWeekIndex('2026-01-07', '2026-01-11', 'sunday')).toBe(2);
    expect(calendarWeekIndex('2026-01-07', '2026-01-03', 'sunday')).toBe(0);
  });

  it('is not thrown off by DST or the new year', () => {
    // US spring forward is on Sunday 2026-03-08, which ends the Monday week of 03-02.
    expect(calendarWeekIndex('2026-03-04', '2026-03-08')).toBe(1);
    expect(calendarWeekIndex('2026-03-04', '2026-03-09')).toBe(2);
    expect(calendarWeekIndex('2026-12-30', '2027-01-03')).toBe(1);
    expect(calendarWeekIndex('2026-12-30', '2027-01-04')).toBe(2);
  });
});

describe('sameCalendarWeek', () => {
  it('compares weeks from the week start day', () => {
    expect(sameCalendarWeek('2026-02-02', '2026-02-08')).toBe(true);
    expect(sameCalendarWeek('2026-02-08', '2026-02-09')).toBe(false);
    // The same two days fall in one week when weeks start on Sunday.
    expect(sameCalendarWeek('2026-02-08', '2026-02-09', 'sunday')).toBe(true);
    expect(sameCalendarWeek('2026-02-07', '2026-02-08', 'sunday')).toBe(false);
  });
});
