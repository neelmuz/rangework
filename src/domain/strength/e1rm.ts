// Estimated 1RM and personal records (TRAINING_RULES 7). Loads are compared in kg, so a set
// logged in lb and one logged in kg compare fairly. Records are kept per exercise id, so a
// gym lift and its home variant never share a record.

export type SetKind = 'warmup' | 'working' | 'failure';

export interface SetLog {
  exerciseId: string;
  kind: SetKind;
  reps: number;
  loadKg: number;
  done: boolean;
  date: string;
  /** Ladder level for bodyweight ladder work. */
  ladderLevel?: number;
}

/** Epley estimate. Only for 1 to 10 reps and a load above 0. One rep is the load itself. */
export function e1rm(load: number, reps: number): number | null {
  if (!Number.isFinite(load) || !Number.isFinite(reps)) return null;
  if (!(load > 0) || reps < 1 || reps > 10) return null;
  return reps === 1 ? load : load * (1 + reps / 30);
}

/** A set that counts: done, and not a warm-up. */
export const countsAsWork = (s: Pick<SetLog, 'kind' | 'done'>) =>
  s.done && s.kind !== 'warmup';

const kgKey = (kg: number) => String(Math.round(kg * 100) / 100);

export type PRType =
  'heaviest' | 'reps_at_load' | 'e1rm' | 'ladder_level' | 'ladder_reps';

export interface PR {
  exerciseId: string;
  type: PRType;
  /** kg for heaviest and e1rm, reps for reps_at_load and ladder_reps, the level for ladder_level. */
  value: number;
  /** The load the reps were done at (reps_at_load). */
  loadKg?: number;
  /** The level the reps were done at (ladder_reps). */
  level?: number;
  date: string;
  /** The record before this one. Missing when there was none. */
  previous?: number;
}

interface Best {
  value: number;
  date: string;
}

/** The records held right now for one exercise, from its whole history. */
export interface Records {
  heaviest?: Best;
  e1rm?: Best;
  repsAtLoad: Map<string, Best>;
  ladderLevel?: Best;
  ladderReps: Map<number, Best>;
}

function beats(candidate: number, current: Best | undefined): boolean {
  return current === undefined || candidate > current.value;
}

export function recordsFor(sets: ReadonlyArray<SetLog>): Records {
  const rec: Records = { repsAtLoad: new Map(), ladderReps: new Map() };
  const ordered = [...sets]
    .filter(countsAsWork)
    .sort((a, b) => a.date.localeCompare(b.date));
  for (const s of ordered) {
    if (s.ladderLevel !== undefined) {
      if (beats(s.ladderLevel, rec.ladderLevel))
        rec.ladderLevel = { value: s.ladderLevel, date: s.date };
      if (beats(s.reps, rec.ladderReps.get(s.ladderLevel))) {
        rec.ladderReps.set(s.ladderLevel, { value: s.reps, date: s.date });
      }
      continue;
    }
    if (s.loadKg > 0 && beats(s.loadKg, rec.heaviest))
      rec.heaviest = { value: s.loadKg, date: s.date };
    if (s.loadKg > 0 && beats(s.reps, rec.repsAtLoad.get(kgKey(s.loadKg)))) {
      rec.repsAtLoad.set(kgKey(s.loadKg), { value: s.reps, date: s.date });
    }
    const est = e1rm(s.loadKg, s.reps);
    if (est !== null && beats(est, rec.e1rm)) rec.e1rm = { value: est, date: s.date };
  }
  return rec;
}

/**
 * Records broken by a session. `history` is everything logged before it, `session` is the new
 * sets. The first time an exercise is done there is nothing to beat, so nothing is flagged.
 * A tie is not a record. Sets are grouped by exercise.
 */
export function detectPRs(
  history: ReadonlyArray<SetLog>,
  session: ReadonlyArray<SetLog>,
): PR[] {
  const out: PR[] = [];
  const ids = [...new Set(session.filter(countsAsWork).map((s) => s.exerciseId))];
  for (const exerciseId of ids) {
    const before = history.filter((s) => s.exerciseId === exerciseId && countsAsWork(s));
    if (before.length === 0) continue;
    const prior = recordsFor(before);
    const now = recordsFor(session.filter((s) => s.exerciseId === exerciseId));

    if (now.heaviest && prior.heaviest && now.heaviest.value > prior.heaviest.value) {
      out.push({
        exerciseId,
        type: 'heaviest',
        value: now.heaviest.value,
        date: now.heaviest.date,
        previous: prior.heaviest.value,
      });
    }
    for (const [key, best] of now.repsAtLoad) {
      const old = prior.repsAtLoad.get(key);
      if (old && best.value > old.value) {
        out.push({
          exerciseId,
          type: 'reps_at_load',
          value: best.value,
          loadKg: Number(key),
          date: best.date,
          previous: old.value,
        });
      }
    }
    if (now.e1rm && prior.e1rm && now.e1rm.value > prior.e1rm.value) {
      out.push({
        exerciseId,
        type: 'e1rm',
        value: now.e1rm.value,
        date: now.e1rm.date,
        previous: prior.e1rm.value,
      });
    }
    if (
      now.ladderLevel &&
      prior.ladderLevel &&
      now.ladderLevel.value > prior.ladderLevel.value
    ) {
      out.push({
        exerciseId,
        type: 'ladder_level',
        value: now.ladderLevel.value,
        date: now.ladderLevel.date,
        previous: prior.ladderLevel.value,
      });
    }
    for (const [level, best] of now.ladderReps) {
      const old = prior.ladderReps.get(level);
      if (old && best.value > old.value) {
        out.push({
          exerciseId,
          type: 'ladder_reps',
          value: best.value,
          level,
          date: best.date,
          previous: old.value,
        });
      }
    }
  }
  return out;
}
