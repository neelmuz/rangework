import { liftSetsToCsv } from './csv';
import type { LiftSession, LiftSet } from './schemas';

const session = (id: string, date: string, exerciseIds: string[]): LiftSession => ({
  id,
  date,
  location: 'gym',
  focus: 'push',
  startedAt: `${date}T09:00:00.000Z`,
  status: 'done',
  exercises: exerciseIds.map((exerciseId) => ({ exerciseId })),
});

const set = (
  id: string,
  sessionId: string,
  exerciseId: string,
  order: number,
): LiftSet => ({
  id,
  sessionId,
  exerciseId,
  order,
  kind: 'working',
  reps: 8,
  load: 100,
  unit: 'lb',
  loadKg: 45.36,
  done: true,
});

describe('liftSetsToCsv', () => {
  it('writes the header and one row per set, oldest session first', () => {
    const csv = liftSetsToCsv(
      [session('b', '2026-12-08', ['press']), session('a', '2026-12-01', ['press'])],
      [
        set('s1', 'b', 'press', 0),
        set('s2', 'a', 'press', 0),
        set('s3', 'a', 'press', 1),
      ],
      { press: 'Chest press' },
    );
    const lines = csv.trimEnd().split('\r\n');
    expect(lines[0]).toBe(
      'date,session_id,exercise_id,exercise_name,set_order,set_kind,reps,load,unit,load_kg',
    );
    expect(lines).toHaveLength(4);
    expect(lines[1]).toBe('2026-12-01,a,press,Chest press,0,working,8,100,lb,45.36');
    expect(lines[3].startsWith('2026-12-08,b')).toBe(true);
  });

  it('quotes names that contain commas and quotes', () => {
    const csv = liftSetsToCsv(
      [session('a', '2026-12-01', ['x'])],
      [set('s1', 'a', 'x', 0)],
      {
        x: 'Press, "wide" grip',
      },
    );
    expect(csv).toContain('"Press, ""wide"" grip"');
  });

  it('groups sets by exercise order within a session', () => {
    const csv = liftSetsToCsv(
      [session('a', '2026-12-01', ['row', 'press'])],
      [set('s1', 'a', 'press', 0), set('s2', 'a', 'row', 0)],
      {},
    );
    const rows = csv.trimEnd().split('\r\n').slice(1);
    expect(rows[0]).toContain(',row,');
    expect(rows[1]).toContain(',press,');
  });

  it('returns only the header when there are no sets', () => {
    expect(liftSetsToCsv([], [], {}).trimEnd().split('\r\n')).toHaveLength(1);
  });
});
