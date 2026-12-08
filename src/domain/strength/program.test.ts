import { DEFAULT_PROGRAM, type ProgramConfig } from '../../config/program';
import { isFailureWeek, phaseFor, programWeek, restFor, setsAndReps } from './program';

describe('phaseFor (TRAINING_RULES 1: weeks 1-2, 3-5, 6 on)', () => {
  it.each([
    [0, 1], // before the program starts
    [1, 1],
    [2, 1],
    [3, 2],
    [4, 2],
    [5, 2],
    [6, 3],
    [7, 3],
    [52, 3],
  ] as const)('week %i is phase %i', (week, phase) => {
    expect(phaseFor(week, DEFAULT_PROGRAM)).toBe(phase);
  });

  it('follows phase lengths set in the program config', () => {
    const custom: ProgramConfig = {
      ...DEFAULT_PROGRAM,
      phases: [
        { sets: 5, reps: 10, weeks: 1 },
        { sets: 4, reps: 8, weeks: 4 },
        { sets: 5, reps: 5 },
      ],
    };
    expect([1, 2, 5, 6].map((w) => phaseFor(w, custom))).toEqual([1, 2, 2, 3]);
  });
});

describe('isFailureWeek', () => {
  it.each([
    [0, false],
    [1, false],
    [2, true],
    [3, false],
    [4, true],
    [6, true],
    [10, true],
    [11, false],
  ])('every other week: week %i is %s', (week, expected) => {
    expect(isFailureWeek(week, 'every_other')).toBe(expected);
  });

  it('every week and off', () => {
    expect([1, 2, 3, 7].map((w) => isFailureWeek(w, 'every'))).toEqual([
      true,
      true,
      true,
      true,
    ]);
    expect(isFailureWeek(0, 'every')).toBe(false);
    expect([1, 2, 3, 4].map((w) => isFailureWeek(w, 'off'))).toEqual([
      false,
      false,
      false,
      false,
    ]);
  });
});

describe('setsAndReps', () => {
  it('is 5 x 10, then 4 x 8, then 5 x 5', () => {
    expect([1, 2, 3].map((p) => setsAndReps(p as 1 | 2 | 3, DEFAULT_PROGRAM))).toEqual([
      { sets: 5, reps: 10 },
      { sets: 4, reps: 8 },
      { sets: 5, reps: 5 },
    ]);
  });
});

describe('restFor (TRAINING_RULES 4.2)', () => {
  it.each([
    [1, 'compound', 'load', 90],
    [1, 'isolation', 'load', 90],
    [2, 'compound', 'load', 90],
    [2, 'isolation', 'band_level', 90],
    [3, 'compound', 'load', 180],
    [3, 'isolation', 'load', 90],
    [3, 'compound', 'band_level', 180],
    [1, 'compound', 'ladder', 90],
    [3, 'compound', 'ladder', 90],
    [3, 'isolation', 'reps', 90],
  ] as const)('phase %i %s %s rests %i s', (phase, kind, scheme, seconds) => {
    expect(restFor(phase, kind, scheme, DEFAULT_PROGRAM)).toBe(seconds);
  });

  it('uses edited defaults', () => {
    const custom = {
      ...DEFAULT_PROGRAM,
      restSec: { early: 60, phase3Compound: 240, phase3Isolation: 75, ladder: 100 },
    };
    expect(restFor(1, 'compound', 'load', custom)).toBe(60);
    expect(restFor(3, 'compound', 'load', custom)).toBe(240);
    expect(restFor(3, 'isolation', 'load', custom)).toBe(75);
    expect(restFor(3, 'compound', 'ladder', custom)).toBe(100);
  });
});

describe('programWeek', () => {
  it('is the calendar week of the first logged session', () => {
    // First session on a Wednesday. Weeks run Monday to Sunday.
    const first = '2026-01-07';
    expect(programWeek(first, '2026-01-05')).toBe(1);
    expect(programWeek(first, '2026-01-11')).toBe(1);
    expect(programWeek(first, '2026-01-12')).toBe(2);
    expect(programWeek(first, '2026-01-04')).toBe(0);
  });

  it('follows the week start day', () => {
    expect(programWeek('2026-01-07', '2026-01-10', 'sunday')).toBe(1);
    expect(programWeek('2026-01-07', '2026-01-11', 'sunday')).toBe(2);
  });

  it('crosses DST and the new year', () => {
    expect(programWeek('2026-03-04', '2026-03-09')).toBe(2);
    expect(programWeek('2026-12-30', '2027-01-04')).toBe(2);
  });

  it('puts week 6 five weeks after week 1', () => {
    expect(phaseFor(programWeek('2026-01-05', '2026-02-09'), DEFAULT_PROGRAM)).toBe(3);
    expect(phaseFor(programWeek('2026-01-05', '2026-02-08'), DEFAULT_PROGRAM)).toBe(2);
  });
});
