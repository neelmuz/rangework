import { db } from './db';
import {
  checkCustomStretch,
  deleteCustomStretch,
  deleteStretchSession,
  recordSession,
  resetRoutine,
  saveCustomStretch,
  saveFeedback,
  saveManualRoutine,
  type CustomStretchInput,
} from './stretch';

const base: CustomStretchInput = {
  name: 'Neck roll',
  target: 'Neck',
  kind: 'Dynamic',
  secs: 30,
  sides: ['Left', 'Right'],
  cues: ['Tilt the ear toward the shoulder.'],
  feel: 'Gentle pull.',
  easy: 'Smaller range.',
  avoid: 'No backward roll.',
  pose: 'custom',
};

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe('manual routines', () => {
  const rows = [{ id: 'lunge', secs: 40, rest: 5, rounds: 3, sides: ['Left', 'Right'] }];

  it('saves an edit as manual, with no rest', async () => {
    await saveManualRoutine(2, rows, new Date('2026-12-08T10:00:00Z'));
    const stored = await db.stretchRoutines.get(2);
    expect(stored?.manual).toBe(true);
    expect(stored?.updatedAt).toBe('2026-12-08T10:00:00.000Z');
    expect(stored?.rows).toEqual([{ ...rows[0], rest: 0 }]);
  });

  it('rejects rows that break the limits and writes nothing', async () => {
    await expect(saveManualRoutine(2, [{ ...rows[0], secs: 2 }])).rejects.toThrow();
    await expect(saveManualRoutine(2, [{ ...rows[0], rounds: 11 }])).rejects.toThrow();
    await expect(
      saveManualRoutine(2, [{ ...rows[0], sides: ['Sideways'] }]),
    ).rejects.toThrow();
    expect(await db.stretchRoutines.count()).toBe(0);
  });

  it('replaces an earlier edit and can be reset', async () => {
    await saveManualRoutine(2, rows);
    await saveManualRoutine(2, [{ ...rows[0], secs: 60 }]);
    expect((await db.stretchRoutines.get(2))?.rows[0].secs).toBe(60);
    await resetRoutine(2);
    expect(await db.stretchRoutines.get(2)).toBeUndefined();
    await expect(resetRoutine(2)).resolves.toBeUndefined();
  });
});

describe('custom stretches', () => {
  it('saves a valid stretch with a custom_ id and trims the text', async () => {
    const result = await saveCustomStretch({
      ...base,
      name: '  Neck roll  ',
      cues: ['  Tilt gently.  ', '', '   '],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.id).toMatch(/^custom_[a-zA-Z0-9_-]{1,80}$/);
    expect(result.value.name).toBe('Neck roll');
    expect(result.value.cues).toEqual(['Tilt gently.']);
    expect(await db.stretchExercises.get(result.value.id)).toEqual(result.value);
  });

  it('gives each stretch its own id', async () => {
    const a = await saveCustomStretch(base);
    const b = await saveCustomStretch(base);
    expect(a.ok && b.ok && a.value.id !== b.value.id).toBe(true);
    expect(await db.stretchExercises.count()).toBe(2);
  });

  it.each([
    ['name', { name: '   ' }],
    ['name', { name: 'x'.repeat(101) }],
    ['secs', { secs: 4 }],
    ['secs', { secs: 601 }],
    ['secs', { secs: 30.5 }],
    ['cues', { cues: [] }],
    ['cues', { cues: ['  '] }],
    ['cues', { cues: Array.from({ length: 21 }, (_, i) => `Cue ${i}`) }],
    ['cues', { cues: ['x'.repeat(501)] }],
    ['feel', { feel: 'x'.repeat(501) }],
    ['kind', { kind: 'Stretch' as never }],
    ['sides', { sides: ['Left'] }],
    ['pose', { pose: '' }],
  ])('names the %s field when it is invalid', (field, patch) => {
    const result = checkCustomStretch({ ...base, ...patch });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(Object.keys(result.errors)).toContain(field);
    expect(result.errors[field]).toMatch(/\w/);
  });

  it('writes nothing when the stretch is invalid', async () => {
    const result = await saveCustomStretch({ ...base, name: '' });
    expect(result.ok).toBe(false);
    expect(await db.stretchExercises.count()).toBe(0);
  });

  it('reports every bad field at once', () => {
    const result = checkCustomStretch({ ...base, name: '', secs: 1, cues: [] });
    expect(result.ok).toBe(false);
    if (!result.ok)
      expect(Object.keys(result.errors).sort()).toEqual(['cues', 'name', 'secs']);
  });

  it('deletes a stretch and removes it from edited routines', async () => {
    const a = await saveCustomStretch(base);
    if (!a.ok) throw new Error('setup');
    const id = a.value.id;
    await saveManualRoutine(1, [
      { id, secs: 30, rest: 0, rounds: 2, sides: ['Left', 'Right'] },
      { id: 'lunge', secs: 30, rest: 0, rounds: 2, sides: ['Left', 'Right'] },
    ]);
    await saveManualRoutine(3, [
      { id, secs: 30, rest: 0, rounds: 2, sides: ['Left', 'Right'] },
    ]);
    await saveManualRoutine(4, [
      { id: 'lunge', secs: 30, rest: 0, rounds: 2, sides: ['Left', 'Right'] },
    ]);

    await deleteCustomStretch(id);

    expect(await db.stretchExercises.get(id)).toBeUndefined();
    expect((await db.stretchRoutines.get(1))?.rows.map((r) => r.id)).toEqual(['lunge']);
    // A routine with nothing left falls back to the suggested one.
    expect(await db.stretchRoutines.get(3)).toBeUndefined();
    expect((await db.stretchRoutines.get(4))?.rows).toHaveLength(1);
  });
});

describe('sessions', () => {
  it('records a finished session', async () => {
    const row = await recordSession(
      { date: '2026-12-08', region: 3, quick: false, rows: [], durationSec: 612.4 },
      new Date('2026-12-08T10:00:00Z'),
    );
    expect(row).toMatchObject({
      date: '2026-12-08',
      region: 3,
      quick: false,
      durationSec: 612,
      completed: true,
    });
    expect(await db.stretchSessions.get(row.id)).toEqual(row);
  });

  it('orders two sessions on the same day by when they were recorded', async () => {
    const first = await recordSession(
      { date: '2026-12-08', region: 1, quick: false, rows: [], durationSec: 600 },
      new Date('2026-12-08T09:00:00Z'),
    );
    const second = await recordSession(
      { date: '2026-12-08', region: 2, quick: false, rows: [], durationSec: 600 },
      new Date('2026-12-08T18:00:00Z'),
    );
    expect(first.id < second.id).toBe(true);
  });

  it('never records a negative length', async () => {
    const row = await recordSession({
      date: '2026-12-08',
      region: 0,
      quick: true,
      rows: [],
      durationSec: -5,
    });
    expect(row.durationSec).toBe(0);
    expect(row.quick).toBe(true);
  });
});

describe('feedback', () => {
  const input = {
    week: 2,
    region: 4,
    rating: 'hard' as const,
    pain: false,
    date: '2026-12-08',
  };

  it('saves one row per region per week', async () => {
    await saveFeedback(input);
    await saveFeedback({ ...input, rating: 'easy', pain: true });
    expect(await db.stretchFeedback.count()).toBe(1);
    expect(await db.stretchFeedback.get('w2-r4')).toMatchObject({
      rating: 'easy',
      pain: true,
    });
  });

  it('keeps other regions and weeks apart', async () => {
    await saveFeedback(input);
    await saveFeedback({ ...input, region: 5 });
    await saveFeedback({ ...input, week: 3 });
    expect(await db.stretchFeedback.count()).toBe(3);
  });
});

describe('feedback from an imported Kick Range file', () => {
  const input = {
    week: 1,
    region: 0,
    rating: 'hard' as const,
    pain: false,
    date: '2026-12-08',
  };

  it('updates the imported row instead of adding a second one', async () => {
    await db.stretchFeedback.put({
      id: 'legacy-w1-r0',
      week: 1,
      region: 0,
      rating: 'easy',
      pain: false,
    });
    const row = await saveFeedback(input);
    expect(row.id).toBe('legacy-w1-r0');
    expect(await db.stretchFeedback.count()).toBe(1);
    expect(await db.stretchFeedback.get('legacy-w1-r0')).toMatchObject({
      rating: 'hard',
    });
  });

  it('collapses rows that were already doubled', async () => {
    await db.stretchFeedback.put({
      id: 'legacy-w1-r0',
      week: 1,
      region: 0,
      rating: 'easy',
      pain: false,
    });
    await db.stretchFeedback.put({
      id: 'w1-r0',
      week: 1,
      region: 0,
      rating: 'right',
      pain: false,
    });
    await db.stretchFeedback.put({
      id: 'w1-r3',
      week: 1,
      region: 3,
      rating: 'easy',
      pain: false,
    });
    await saveFeedback(input);
    const rows = (await db.stretchFeedback.toArray()).sort((a, b) =>
      a.id.localeCompare(b.id),
    );
    expect(rows.map((r) => r.id)).toEqual(['legacy-w1-r0', 'w1-r3']);
    expect(rows[0].rating).toBe('hard');
    expect(rows[1].rating).toBe('easy');
  });

  it('keeps another week and region apart', async () => {
    await db.stretchFeedback.put({
      id: 'legacy-w2-r0',
      week: 2,
      region: 0,
      rating: 'easy',
      pain: false,
    });
    await saveFeedback(input);
    expect(await db.stretchFeedback.count()).toBe(2);
  });
});

describe('deleting a stretch session', () => {
  it('removes the session and leaves feedback alone', async () => {
    const row = await recordSession({
      date: '2026-12-08',
      region: 3,
      quick: false,
      rows: [],
      durationSec: 600,
    });
    await saveFeedback({
      week: 1,
      region: 3,
      rating: 'right',
      pain: false,
      date: '2026-12-08',
    });
    await deleteStretchSession(row.id);
    expect(await db.stretchSessions.get(row.id)).toBeUndefined();
    expect(await db.stretchFeedback.count()).toBe(1);
  });
});
