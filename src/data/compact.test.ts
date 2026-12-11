import { db } from './db';
import { compactOldSets, expandSummary, loadAllSets, withSummaries } from './compact';
import { loadLiftData, deleteLiftSession, loadSummary } from './lift';
import { setHistory } from './liftContext';
import { liftSetsToCsv } from './csv';
import { exportBackup, parseBackup, applyImport } from './backup';
import { prTimeline, sessionSeries, exercisesWithHistory } from '../domain/progress/strength';
import { recordsFor } from '../domain/strength/e1rm';
import type { LiftSession, LiftSet } from './schemas';

const TODAY = '2026-12-11';
const KG = 0.45359237;

function session(id: string, date: string, ids: string[], ladder = false): LiftSession {
  return {
    id,
    date,
    location: 'gym',
    focus: 'push',
    startedAt: `${date}T10:00:00.000Z`,
    endedAt: `${date}T11:00:00.000Z`,
    status: 'done',
    exercises: ids.map((exerciseId) => ({
      exerciseId,
      ...(ladder && exerciseId === 'pushup'
        ? { plan: { phase: 1, week: 1, scheme: 'ladder' as const, sets: 3, targetSets: 3, reps: 10, measure: 'reps' as const, unit: 'lb' as const, restSec: 60, needsStart: false, ladderLevel: 2 } }
        : {}),
    })),
  };
}

let counter = 0;
function set(sessionId: string, exerciseId: string, order: number, kind: LiftSet['kind'], reps: number, lb: number, done = true): LiftSet {
  return { id: `s${counter++}`, sessionId, exerciseId, order, kind, reps, load: lb, unit: 'lb', loadKg: Math.round(lb * KG * 100) / 100, done };
}

async function seed() {
  const sessions = [
    session('a', '2025-01-10', ['bench', 'pushup'], true),
    session('b', '2025-06-02', ['bench']),
    session('c', '2025-12-20', ['bench']), // inside the 12 months
    session('d', '2026-11-30', ['bench']),
  ];
  await db.liftSessions.bulkPut(sessions);
  const sets: LiftSet[] = [];
  for (const [sid, base] of [['a', 100], ['b', 110], ['c', 115], ['d', 120]] as const) {
    sets.push(set(sid, 'bench', 0, 'warmup', 5, 45));
    sets.push(set(sid, 'bench', 1, 'working', 8, base));
    sets.push(set(sid, 'bench', 2, 'working', 6, base + 5));
    sets.push(set(sid, 'bench', 3, 'failure', 10, base - 20));
    sets.push(set(sid, 'bench', 4, 'working', 5, base + 10, false)); // not done
  }
  sets.push(set('a', 'pushup', 0, 'working', 12, 0), set('a', 'pushup', 1, 'working', 10, 0));
  await db.liftSets.bulkPut(sets);
}

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

const readers = async () => {
  const data = await loadLiftData();
  const history = setHistory(data.sessions, data.sets);
  return {
    series: sessionSeries(history, 'bench'),
    prs: prTimeline(history, 'bench'),
    pushupPrs: prTimeline(history, 'pushup'),
    pushupSeries: sessionSeries(history, 'pushup'),
    names: exercisesWithHistory(history).sort(),
    records: recordsFor(history.filter((h) => h.exerciseId === 'bench')),
  };
};

describe('compaction', () => {
  it('gives the same charts, PRs and records before and after', async () => {
    await seed();
    const before = await readers();
    expect(before.prs.length).toBeGreaterThan(0);
    expect(await compactOldSets(TODAY)).toBe(2);
    const after = await readers();
    expect(after).toEqual(before);
  });

  it('keeps only the counted sets of old sessions and leaves new ones alone', async () => {
    await seed();
    const rawBefore = await db.liftSets.count();
    await compactOldSets(TODAY);
    expect(await db.liftSets.where('sessionId').anyOf('a', 'b').count()).toBe(0);
    expect(await db.liftSets.where('sessionId').anyOf('c', 'd').count()).toBe(10);
    expect(await db.liftSets.count()).toBeLessThan(rawBefore);
    const sum = await db.liftSummaries.get('a:bench');
    expect(sum?.sets.map((s) => s.kind)).toEqual(['working', 'working', 'failure']);
    expect(sum?.startedAt).toBe('2025-01-10T10:00:00.000Z');
    const ladder = await db.liftSummaries.get('a:pushup');
    expect(ladder?.ladderLevel).toBe(2);
    expect(await db.liftSessions.count()).toBe(4);
  });

  it('is safe to run twice', async () => {
    await seed();
    await compactOldSets(TODAY);
    const summaries = await db.liftSummaries.toArray();
    expect(await compactOldSets(TODAY)).toBe(0);
    expect(await db.liftSummaries.toArray()).toEqual(summaries);
  });

  it('skips active sessions and sessions inside the year', async () => {
    await db.liftSessions.put({ ...session('x', '2024-01-01', ['bench']), status: 'active' });
    await db.liftSets.put(set('x', 'bench', 0, 'working', 5, 100));
    expect(await compactOldSets(TODAY)).toBe(0);
    expect(await db.liftSets.count()).toBe(1);
  });

  it('does not double count a session that has both raw sets and a summary', async () => {
    await seed();
    await compactOldSets(TODAY);
    const before = await readers();
    // A merged backup puts the raw sets of session a back next to its summary.
    await db.liftSets.put(set('a', 'bench', 1, 'working', 8, 100));
    const merged = await readers();
    expect(merged.series.find((p) => p.date === '2025-01-10')?.volume).toBeDefined();
    expect(merged.names).toEqual(before.names);
    expect(withSummaries(await db.liftSets.toArray(), await db.liftSummaries.toArray()).filter((s) => s.sessionId === 'a' && s.exerciseId === 'bench')).toHaveLength(1);
  });

  it('expands a summary into done set rows in kg', () => {
    const rows = expandSummary({ id: 's:e', sessionId: 's', exerciseId: 'e', date: '2025-01-01', startedAt: '2025-01-01T10:00:00.000Z', sets: [{ kind: 'working', reps: 5, loadKg: 50 }, { kind: 'failure', reps: 9, loadKg: 40 }] });
    expect(rows.map((r) => [r.order, r.kind, r.reps, r.loadKg, r.unit, r.done])).toEqual([[0, 'working', 5, 50, 'kg', true], [1, 'failure', 9, 40, 'kg', true]]);
  });

  it('exports summaries in the CSV and the backup, and round trips them', async () => {
    await seed();
    await compactOldSets(TODAY);
    const sessions = await db.liftSessions.toArray();
    const csv = liftSetsToCsv(sessions, await loadAllSets(), { bench: 'Bench', pushup: 'Pushup' });
    expect(csv.split('\n').filter((l) => l.includes(',a,')).length).toBeGreaterThan(0);

    const backup = JSON.parse(JSON.stringify(await exportBackup()));
    expect(backup.data.liftSummaries.length).toBe(3);
    const before = await readers();
    await Promise.all(db.tables.map((t) => t.clear()));
    await applyImport(parseBackup(backup), 'replace');
    expect(await readers()).toEqual(before);
  });

  it('keeps the fuller summary when a merged backup leaves raw rows next to one', async () => {
    await seed();
    await db.liftSummaries.put({ id: 'a:bench', sessionId: 'a', exerciseId: 'bench', date: '2025-01-10', startedAt: '2025-01-10T10:00:00.000Z', sets: [{ kind: 'working', reps: 8, loadKg: 45 }, { kind: 'working', reps: 6, loadKg: 47 }, { kind: 'working', reps: 5, loadKg: 49 }, { kind: 'failure', reps: 9, loadKg: 40 }] });
    await compactOldSets(TODAY);
    expect((await db.liftSummaries.get('a:bench'))?.sets).toHaveLength(4);
  });

  it('removes rows of a session with no counted sets and writes no summary', async () => {
    await db.liftSessions.put(session('w', '2024-03-01', ['bench']));
    await db.liftSets.bulkPut([set('w', 'bench', 0, 'warmup', 5, 45), set('w', 'bench', 1, 'working', 5, 100, false)]);
    expect(await compactOldSets(TODAY)).toBe(1);
    expect(await db.liftSets.count()).toBe(0);
    expect(await db.liftSummaries.count()).toBe(0);
  });

  it('still shows the session summary screen data for a compacted session', async () => {
    await seed();
    await compactOldSets(TODAY);
    const summary = await loadSummary('a');
    expect(summary?.workSets).toBe(5);
    expect(summary?.volumeKg).toBeGreaterThan(0);
  });

  it('lists mixed old and new sets in the CSV, old ones as kg', async () => {
    await seed();
    await compactOldSets(TODAY);
    const csv = liftSetsToCsv(await db.liftSessions.toArray(), await loadAllSets(), { bench: 'Bench', pushup: 'Pushup' }).split('\n');
    expect(csv.some((l) => l.startsWith('2025-01-10') && true)).toBe(true);
    expect(csv.some((l) => l.startsWith('2026-11-30') && l.includes(',lb,'))).toBe(true);
    expect(csv.some((l) => l.startsWith('2025-01-10') && l.includes(',kg,'))).toBe(true);
  });

  it('deleting a session removes its summaries', async () => {
    await seed();
    await compactOldSets(TODAY);
    await deleteLiftSession('a');
    expect(await db.liftSummaries.where('sessionId').equals('a').count()).toBe(0);
    expect(await db.liftSummaries.count()).toBe(1);
  });
});
