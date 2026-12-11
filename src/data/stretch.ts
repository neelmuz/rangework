import { db } from './db';
import {
  routineRowSchema,
  stretchExerciseSchema,
  type StretchExercise,
  type StretchFeedback,
  type StretchRoutine,
  type StretchSession,
} from './schemas';
import type { Rating } from '../domain/stretch/bands';
import type { RoutineRow } from '../domain/stretch/routine';

// Stretch writes. Reads come from live queries in the UI.

/** Seed stretches and routines are bundled. Only edits and custom stretches are stored. */

export async function saveManualRoutine(
  region: number,
  rows: RoutineRow[],
  now: Date = new Date(),
): Promise<void> {
  const clean = rows.map((r) => routineRowSchema.parse({ ...r, rest: 0 }));
  const row: StretchRoutine = {
    region,
    rows: clean,
    manual: true,
    updatedAt: now.toISOString(),
  };
  await db.stretchRoutines.put(row);
}

/** Back to the suggested routine. Deletes the stored edit. */
export async function resetRoutine(region: number): Promise<void> {
  await db.stretchRoutines.delete(region);
}

export type CustomStretchInput = Omit<StretchExercise, 'id'>;

const FIELD_MESSAGES: Record<string, string> = {
  name: 'Enter a name of up to 100 characters.',
  target: 'The target can be up to 100 characters.',
  kind: 'Choose Hold or Dynamic.',
  secs: 'Hold time must be 5 to 600 seconds.',
  sides: 'Choose how the sides work.',
  cues: 'Enter 1 to 20 cues, one per line, up to 500 characters each.',
  feel: 'This can be up to 500 characters.',
  easy: 'This can be up to 500 characters.',
  avoid: 'This can be up to 500 characters.',
  pose: 'Choose a pose picture.',
};

export type CustomStretchResult =
  { ok: true; value: StretchExercise } | { ok: false; errors: Record<string, string> };

function newCustomId(): string {
  return `custom_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

/** Checks a custom stretch and gives one friendly message per bad field. */
export function checkCustomStretch(
  input: CustomStretchInput,
  id: string = newCustomId(),
): CustomStretchResult {
  const trimmed = {
    ...input,
    name: input.name.trim(),
    target: input.target.trim(),
    cues: input.cues.map((c) => c.trim()).filter(Boolean),
  };
  const parsed = stretchExerciseSchema.safeParse({ ...trimmed, id });
  if (parsed.success) return { ok: true, value: parsed.data };
  const errors: Record<string, string> = {};
  for (const issue of parsed.error.issues) {
    const field = String(issue.path[0] ?? 'form');
    errors[field] ??= FIELD_MESSAGES[field] ?? 'This value is not valid.';
  }
  return { ok: false, errors };
}

export async function saveCustomStretch(
  input: CustomStretchInput,
): Promise<CustomStretchResult> {
  const result = checkCustomStretch(input);
  if (result.ok) await db.stretchExercises.put(result.value);
  return result;
}

/** Deletes a custom stretch and takes it out of every edited routine. */
export async function deleteCustomStretch(id: string): Promise<void> {
  await db.transaction('rw', db.stretchExercises, db.stretchRoutines, async () => {
    await db.stretchExercises.delete(id);
    for (const routine of await db.stretchRoutines.toArray()) {
      if (!routine.rows.some((r) => r.id === id)) continue;
      const rows = routine.rows.filter((r) => r.id !== id);
      // An edited routine with nothing left falls back to the suggested one.
      if (rows.length === 0) await db.stretchRoutines.delete(routine.region);
      else await db.stretchRoutines.put({ ...routine, rows });
    }
  });
}

/** Ids sort by time, so two sessions on the same day keep their order. */
function newSessionId(now: Date): string {
  return `ss-${String(now.getTime()).padStart(14, '0')}-${Math.random().toString(36).slice(2, 6)}`;
}

export interface SessionRecord {
  date: string;
  region: number;
  quick: boolean;
  paired?: boolean;
  rows: RoutineRow[];
  durationSec: number;
}

export async function recordSession(
  record: SessionRecord,
  now: Date = new Date(),
): Promise<StretchSession> {
  const row: StretchSession = {
    id: newSessionId(now),
    date: record.date,
    region: record.region,
    quick: record.quick,
    ...(record.paired ? { paired: true } : {}),
    rows: record.rows,
    durationSec: Math.max(0, Math.round(record.durationSec)),
    completed: true,
  };
  await db.stretchSessions.put(row);
  return row;
}

/** Deletes a logged stretch session. The rotation and the Today dots follow from the sessions left. */
export async function deleteStretchSession(id: string): Promise<void> {
  await db.stretchSessions.delete(id);
}

/** One rating per region per week. A second rating in the same week replaces the first. */
export async function saveFeedback(input: {
  week: number;
  region: number;
  rating: Rating;
  pain: boolean;
  date: string;
}): Promise<StretchFeedback> {
  return db.transaction('rw', db.stretchFeedback, async () => {
    // A Kick Range import stores its rows under a different id. Reuse whatever row already
    // holds this week and region, and drop any extra, so there is exactly one rating.
    const existing = (await db.stretchFeedback.where('week').equals(input.week).toArray())
      .filter((r) => r.region === input.region)
      .sort((a, b) => a.id.localeCompare(b.id));
    const id = existing[0]?.id ?? `w${input.week}-r${input.region}`;
    for (const extra of existing.slice(1)) await db.stretchFeedback.delete(extra.id);

    const row: StretchFeedback = {
      id,
      week: input.week,
      region: input.region,
      rating: input.rating,
      pain: input.pain,
      date: input.date,
    };
    await db.stretchFeedback.put(row);
    return row;
  });
}
