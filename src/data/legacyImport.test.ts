import fixture from './__fixtures__/kick-range-1.2.json';
import { db } from './db';
import { applyImport, parseBackup } from './backup';
import { BackupError } from './backupError';
import { fromKickRange } from './legacyImport';

const NOW = new Date('2026-12-08T12:00:00Z');

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe('Kick Range 1.2 import', () => {
  it('maps custom stretches, 7 routines, bands and feedback', () => {
    const backup = fromKickRange(fixture, NOW);
    expect(backup.data.stretchExercises.map((e) => e.id)).toEqual(['custom_neck_roll']);
    expect(backup.data.stretchRoutines).toHaveLength(7);
    expect(backup.data.stretchRoutines.map((r) => r.region)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(backup.data.stretchRoutines[2].rows.at(-1)?.id).toBe('custom_neck_roll');
    expect(backup.data.stretchRoutines.map((r) => r.manual)).toEqual([
      false, false, true, false, false, false, false,
    ]);
    expect(backup.data.profile[0].bands).toEqual([1, 0, 2, 1, 0, 3, 1]);
    expect(backup.data.meta[0].stretchStartDate).toBe('2026-01-05');
    expect(backup.data.stretchFeedback).toHaveLength(3);
    expect(backup.data.stretchFeedback).toContainEqual({
      id: 'legacy-w1-r4',
      week: 1,
      region: 4,
      rating: 'hard',
      pain: true,
    });
  });

  it('is detected and accepted by parseBackup, and writes to the database', async () => {
    const backup = parseBackup(structuredClone(fixture));
    await applyImport(backup, 'replace');
    expect(await db.stretchRoutines.count()).toBe(7);
    expect(await db.stretchExercises.count()).toBe(1);
    expect(await db.stretchFeedback.count()).toBe(3);
  });

  it('marks routines as manual when the file has no adaptive block', () => {
    const { adaptive: _adaptive, ...plain } = structuredClone(fixture);
    void _adaptive;
    const backup = fromKickRange(plain, NOW);
    expect(backup.data.stretchRoutines.every((r) => r.manual)).toBe(true);
    expect(backup.data.profile).toHaveLength(0);
    expect(backup.data.stretchFeedback).toHaveLength(0);
  });

  it('names the section when a routine uses an unknown exercise', () => {
    const bad = structuredClone(fixture);
    bad.routines[1][0].id = 'not_a_stretch';
    let error: unknown;
    try {
      fromKickRange(bad, NOW);
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(BackupError);
    expect((error as BackupError).sections).toEqual(['routines']);
    expect((error as BackupError).message).toContain('[1][0]');
  });

  it('names the section when the adaptive block is invalid', () => {
    const bad = structuredClone(fixture) as Record<string, unknown>;
    (bad.adaptive as { levels: number[] }).levels = [1, 2, 3];
    expect(() => fromKickRange(bad, NOW)).toThrow(/adaptive/);
  });

  it('rejects a routine list that is not 7 days', () => {
    const bad = structuredClone(fixture);
    bad.routines.pop();
    expect(() => fromKickRange(bad, NOW)).toThrow(/routines/);
  });
});
