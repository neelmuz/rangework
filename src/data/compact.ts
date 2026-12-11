import { db } from './db';
import { liftSummarySchema, type LiftSet, type LiftSummary } from './schemas';
import { addDays, todayISO } from '../domain/dates';

// Compaction (SPEC_V3 13o). Per-set rows of finished sessions older than 12 months become one
// summary per exercise per session. A summary keeps only the done working and failure sets,
// with the fields records, e1RM and charts read. Readers expand summaries back into set rows,
// so their results are the same before and after.

/** Sessions older than this many days are rolled up. */
export const COMPACT_AFTER_DAYS = 365;

/** The set rows a summary stands for. They are never written back to the table. */
export function expandSummary(summary: LiftSummary): LiftSet[] {
  return summary.sets.map((s, order) => ({
    id: `${summary.id}:${order}`,
    sessionId: summary.sessionId,
    exerciseId: summary.exerciseId,
    order,
    kind: s.kind,
    reps: s.reps,
    // Only the canonical kg value is kept, so the row reads as kg.
    load: s.loadKg,
    unit: 'kg',
    loadKg: s.loadKg,
    done: true,
  }));
}

/**
 * Raw set rows plus the rows summaries stand for. A summary is skipped when raw sets for the
 * same session and exercise exist, so a merged backup never counts a set twice.
 */
export function withSummaries(
  sets: readonly LiftSet[],
  summaries: readonly LiftSummary[],
): LiftSet[] {
  const raw = new Set(sets.map((s) => `${s.sessionId}:${s.exerciseId}`));
  return [...sets, ...summaries.filter((s) => !raw.has(s.id)).flatMap(expandSummary)];
}

/** Every set of every session, from the table and from the summaries. */
export async function loadAllSets(): Promise<LiftSet[]> {
  const [sets, summaries] = await Promise.all([
    db.liftSets.toArray(),
    db.liftSummaries.toArray(),
  ]);
  return withSummaries(sets, summaries);
}

/**
 * Rolls the sets of finished sessions older than a year into summaries and deletes the rows.
 * Safe to run again: a session with no rows left changes nothing. Returns the sessions rolled up.
 * "12 months" is 365 days. Warm-up and not-done sets are dropped, so an old CSV export holds
 * working sets only, in kg.
 */
export async function compactOldSets(today: string = todayISO()): Promise<number> {
  const cutoff = addDays(today, -COMPACT_AFTER_DAYS);
  const ids = (await db.liftSessions.where('status').equals('done').toArray())
    .filter((s) => s.date < cutoff)
    .map((s) => s.id);
  let rolled = 0;
  // One small transaction per session, so a long history never holds the database for a pass.
  for (const id of ids) if (await compactSession(id)) rolled++;
  return rolled;
}

async function compactSession(sessionId: string): Promise<boolean> {
  return db.transaction('rw', db.liftSessions, db.liftSets, db.liftSummaries, async () => {
    const session = await db.liftSessions.get(sessionId);
    if (!session || session.status !== 'done') return false;
    const rows = await db.liftSets.where('sessionId').equals(sessionId).toArray();
    if (rows.length === 0) return false;
    const summaries: LiftSummary[] = [];
    for (const exerciseId of new Set(rows.map((r) => r.exerciseId))) {
      const counted = rows
        .filter((r) => r.exerciseId === exerciseId && r.done && r.kind !== 'warmup')
        .sort((a, b) => a.order - b.order);
      if (counted.length === 0) continue;
      const plan = session.exercises.find((e) => e.exerciseId === exerciseId)?.plan;
      const next = liftSummarySchema.parse({
        id: `${session.id}:${exerciseId}`,
        sessionId: session.id,
        exerciseId,
        date: session.date,
        startedAt: session.startedAt,
        ...(plan?.scheme === 'ladder' && plan.ladderLevel ? { ladderLevel: plan.ladderLevel } : {}),
        sets: counted.map((r) => ({
          kind: r.kind as 'working' | 'failure',
          reps: r.reps,
          loadKg: r.loadKg,
        })),
      });
      // A merged backup can leave raw rows next to a summary. Keep the fuller of the two.
      const existing = await db.liftSummaries.get(next.id);
      if (!existing || existing.sets.length < next.sets.length) summaries.push(next);
    }
    await db.liftSummaries.bulkPut(summaries);
    await db.liftSets.bulkDelete(rows.map((r) => r.id));
    return true;
  });
}
