import type { LiftSession, LiftSet } from './schemas';

const HEADER = [
  'date',
  'session_id',
  'exercise_id',
  'exercise_name',
  'set_order',
  'set_kind',
  'reps',
  'load',
  'unit',
  'load_kg',
];

function cell(value: string | number): string {
  const s = String(value);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** One row per logged set, oldest session first. Lines end with CRLF (RFC 4180). */
export function liftSetsToCsv(
  sessions: LiftSession[],
  sets: LiftSet[],
  exerciseNames: Record<string, string>,
): string {
  const lines = [HEADER.join(',')];
  const ordered = [...sessions].sort(
    (a, b) => a.date.localeCompare(b.date) || a.startedAt.localeCompare(b.startedAt),
  );
  for (const session of ordered) {
    const position = new Map(session.exercises.map((e, i) => [e.exerciseId, i]));
    const mine = sets
      .filter((s) => s.sessionId === session.id)
      .sort(
        (a, b) =>
          (position.get(a.exerciseId) ?? 0) - (position.get(b.exerciseId) ?? 0) ||
          a.order - b.order,
      );
    for (const s of mine) {
      lines.push(
        [
          session.date,
          session.id,
          s.exerciseId,
          exerciseNames[s.exerciseId] ?? s.exerciseId,
          s.order,
          s.kind,
          s.reps,
          s.load,
          s.unit,
          s.loadKg,
        ]
          .map(cell)
          .join(','),
      );
    }
  }
  return lines.join('\r\n') + '\r\n';
}
