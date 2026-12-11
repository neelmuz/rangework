import Dexie from 'dexie';
import { db } from './db';

export interface SpeedResult {
  singleWriteMedianMs: number;
  singleWriteMaxMs: number;
  bulkWrite500Ms: number;
  readMedianMs: number;
  readMaxMs: number;
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)] ?? 0;
};
const r = (n: number) => Math.round(n * 10) / 10;

/**
 * Times writes and reads on a throwaway database, so it shows how fast this device's storage is
 * without touching real data. The database is deleted at the end.
 */
export async function runSpeedCheck(): Promise<SpeedResult> {
  const name = 'rangework-speedcheck';
  const test = new Dexie(name);
  test.version(1).stores({ rows: 'id' });
  const rows = test.table<{ id: number; pad: string }, number>('rows');
  try {
    await test.open();
    const pad = 'x'.repeat(200);
    const writes: number[] = [];
    for (let i = 0; i < 50; i++) {
      const t = performance.now();
      await rows.put({ id: i, pad });
      writes.push(performance.now() - t);
    }
    const tb = performance.now();
    await rows.bulkPut(Array.from({ length: 500 }, (_, i) => ({ id: 1000 + i, pad })));
    const bulk = performance.now() - tb;
    const reads: number[] = [];
    for (let i = 0; i < 50; i++) {
      const t = performance.now();
      await rows.get(i);
      reads.push(performance.now() - t);
    }
    return {
      singleWriteMedianMs: r(median(writes)),
      singleWriteMaxMs: r(Math.max(...writes)),
      bulkWrite500Ms: r(bulk),
      readMedianMs: r(median(reads)),
      readMaxMs: r(Math.max(...reads)),
    };
  } finally {
    test.close();
    await Dexie.delete(name);
  }
}

/** Row count of each real table. A large number here would explain slow reads. */
export async function rowCounts(): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  for (const t of db.tables) out[t.name] = await t.count();
  return out;
}

export function formatSpeed(s: SpeedResult): string[] {
  return [
    `Single write: median ${s.singleWriteMedianMs} ms, slowest ${s.singleWriteMaxMs} ms`,
    `500 rows in one write: ${s.bulkWrite500Ms} ms`,
    `Read: median ${s.readMedianMs} ms, slowest ${s.readMaxMs} ms`,
  ];
}
