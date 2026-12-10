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
    expect(backup.present).toEqual([
      'stretchExercises',
      'stretchRoutines',
      'stretchFeedback',
    ]);
    expect(backup.data.stretchExercises.map((e) => e.id)).toEqual(['custom_neck_roll']);
    expect(backup.data.stretchRoutines).toHaveLength(7);
    expect(backup.data.stretchRoutines.map((r) => r.region)).toEqual([
      0, 1, 2, 3, 4, 5, 6,
    ]);
    expect(backup.data.stretchRoutines[2].rows.at(-1)?.id).toBe('custom_neck_roll');
    expect(backup.data.stretchRoutines.map((r) => r.manual)).toEqual([
      false,
      false,
      true,
      false,
      false,
      false,
      false,
    ]);
    expect(backup.data.profile).toHaveLength(0);
    expect(backup.data.meta).toHaveLength(0);
    expect(backup.patches).toEqual({
      stretchStartDate: '2026-01-05',
      bands: [1, 0, 2, 1, 0, 3, 1],
    });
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
    expect(backup.patches).toBeUndefined();
    expect(backup.data.stretchFeedback).toHaveLength(0);
  });

  describe('against existing data', () => {
    async function seedExisting() {
      await db.profile.put({
        id: 'me',
        goalRegions: [1],
        goalTags: [],
        bands: [3, 3, 3, 3, 3, 3, 3],
        stretchTarget: 4,
        stretchMinutes: 20,
        liftTarget: 5,
        preferredLiftDays: [],
        experience: 'experienced',
        equipment: { keys: ['barbell'] },
        tracks: { lift: true, stretch: true },
        setup: { lift: true, stretch: true },
      });
      await db.meta.put({
        id: 'app',
        schemaVersion: 1,
        programStartDate: '2026-06-01',
        lastBackupAt: '2026-12-01T00:00:00.000Z',
        onboardedAt: '2026-05-30T00:00:00.000Z',
      });
      await db.liftSessions.put({
        id: 'ls1',
        date: '2026-12-01',
        location: 'gym',
        focus: 'push',
        startedAt: '2026-12-01T09:00:00.000Z',
        status: 'done',
        exercises: [],
      });
      await db.stretchSessions.put({
        id: 'ss1',
        date: '2026-12-01',
        region: 0,
        rows: [],
        durationSec: 600,
        completed: true,
      });
      await db.stretchRoutines.put({
        region: 6,
        rows: [],
        manual: true,
        updatedAt: '2026-12-01T00:00:00.000Z',
      });
    }

    for (const mode of ['replace', 'merge'] as const) {
      it(`${mode} keeps the profile, lift log and other meta fields`, async () => {
        await seedExisting();
        await applyImport(parseBackup(structuredClone(fixture)), mode);

        const profile = await db.profile.get('me');
        expect(profile?.liftTarget).toBe(5);
        expect(profile?.equipment.keys).toEqual(['barbell']);
        // Bands from the legacy file update the existing profile.
        expect(profile?.bands).toEqual([1, 0, 2, 1, 0, 3, 1]);

        const meta = await db.meta.get('app');
        expect(meta?.programStartDate).toBe('2026-06-01');
        expect(meta?.lastBackupAt).toBe('2026-12-01T00:00:00.000Z');
        expect(meta?.onboardedAt).toBe('2026-05-30T00:00:00.000Z');
        expect(meta?.stretchStartDate).toBe('2026-01-05');

        expect(await db.liftSessions.count()).toBe(1);
        expect(await db.stretchSessions.count()).toBe(1);
        expect(await db.stretchRoutines.count()).toBe(7);
      });
    }

    it('stores bands in meta when there is no profile yet', async () => {
      await applyImport(parseBackup(structuredClone(fixture)), 'replace');
      expect(await db.profile.count()).toBe(0);
      const meta = await db.meta.get('app');
      expect(meta?.importedBands).toEqual([1, 0, 2, 1, 0, 3, 1]);
      expect(meta?.stretchStartDate).toBe('2026-01-05');
    });

    it('replace clears only the stretch tables the file owns', async () => {
      await seedExisting();
      await db.stretchFeedback.put({
        id: 'old',
        week: 9,
        region: 2,
        rating: 'easy',
        pain: false,
      });
      await applyImport(parseBackup(structuredClone(fixture)), 'replace');
      expect(await db.stretchFeedback.get('old')).toBeUndefined();
      expect(await db.stretchFeedback.count()).toBe(3);
    });
  });

  it('rejects a feedback week outside 1 to 10000', () => {
    for (const week of ['0', '10001', '99999']) {
      const bad = structuredClone(fixture) as unknown as {
        adaptive: { feedback: Record<string, unknown> };
      };
      bad.adaptive.feedback[week] = { '0': { rating: 'easy', pain: false } };
      expect(() => fromKickRange(bad, NOW), week).toThrow(
        /adaptive.*week must be 1 to 10000/,
      );
    }
  });

  it('rejects a start date that is not a real day', () => {
    const bad = structuredClone(fixture) as unknown as { adaptive: { start: string } };
    bad.adaptive.start = '2026-02-31';
    expect(() => fromKickRange(bad, NOW)).toThrow(/adaptive/);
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
