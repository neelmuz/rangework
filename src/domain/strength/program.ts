import type { ProgramConfig, FailureFrequency } from '../../config/program';
import type { WeekStart } from '../../config/app';
import { calendarWeekIndex } from '../dates';

export type Phase = 1 | 2 | 3;

/**
 * Program week, 1 and up. Week 1 is the calendar week that holds the first logged lift
 * session. Returns 0 before that week.
 */
export function programWeek(
  firstSessionDate: string,
  date: string,
  weekStart: WeekStart = 'monday',
): number {
  return calendarWeekIndex(firstSessionDate, date, weekStart);
}

/** The phase for a program week. Weeks before the program starts count as phase 1. */
export function phaseFor(week: number, program: ProgramConfig): Phase {
  const first = program.phases[0].weeks ?? 2;
  const second = program.phases[1].weeks ?? 3;
  if (week <= first) return 1;
  if (week <= first + second) return 2;
  return 3;
}

/** Whether `week` carries the extra final set. Every other week means weeks 2, 4, 6 and so on. */
export function isFailureWeek(week: number, frequency: FailureFrequency): boolean {
  if (week < 1) return false;
  if (frequency === 'every') return true;
  if (frequency === 'every_other') return week % 2 === 0;
  return false;
}

export function setsAndReps(
  phase: Phase,
  program: ProgramConfig,
): { sets: number; reps: number } {
  const p = program.phases[phase - 1];
  return { sets: p.sets, reps: p.reps };
}

export type Scheme = 'load' | 'reps' | 'band_level' | 'ladder';

/** Seconds of rest between sets. Phases 1 and 2 share one default. */
export function restFor(
  phase: Phase,
  kind: 'compound' | 'isolation',
  scheme: Scheme,
  program: ProgramConfig,
): number {
  if (scheme === 'ladder' || scheme === 'reps') return program.restSec.ladder;
  if (phase < 3) return program.restSec.early;
  return kind === 'compound'
    ? program.restSec.phase3Compound
    : program.restSec.phase3Isolation;
}
