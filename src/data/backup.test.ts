import Dexie from 'dexie';
import { RangeworkDB, db } from './db';
import {
  applyImport,
  exportBackup,
  markBackedUp,
  parseBackup,
  previewImport,
} from './backup';
import { BackupError } from './backupError';
import { SCHEMA_VERSION, TABLE_NAMES, injurySchema, liftSummarySchema, type Backup } from './schemas';
import { getMeta, getSettings, repos, saveSettings, setMeta } from './repos';

async function clearAll() {
  await Promise.all(db.tables.map((t) => t.clear()));
}

async function seedOneRowEverywhere() {
  await repos.profile.put({
    id: 'me',
    goalRegions: [0, 5],
    goalTags: ['Splits'],
    bands: [1, 0, 2, 1, 0, 3, 1],
    stretchTarget: 5,
    stretchMinutes: 15,
    liftTarget: 3,
    preferredLiftDays: [0, 2, 4],
    experience: 'new',
    equipment: { keys: ['dumbbell', 'bench'], dumbbellMax: 50, dumbbellStep: 5 },
    tracks: { lift: true, stretch: true },
    setup: { lift: true, stretch: true },
  });
  await saveSettings({ units: 'kg', theme: 'dark' });
  await setMeta({
    programStartDate: '2026-12-07',
    onboardedAt: '2026-12-07T08:00:00.000Z',
  });
  await repos.stretchExercises.put({
    id: 'custom_neck_roll',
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
  });
  await repos.stretchRoutines.put({
    region: 0,
    rows: [{ id: 'lunge', secs: 30, rest: 0, rounds: 2, sides: ['Left', 'Right'] }],
    manual: false,
    updatedAt: '2026-12-08T10:00:00.000Z',
  });
  await repos.stretchSessions.put({
    id: 'ss1',
    date: '2026-12-08',
    region: 0,
    rows: [],
    durationSec: 900,
    completed: true,
  });
  await repos.stretchFeedback.put({
    id: 'f1',
    week: 1,
    region: 0,
    rating: 'right',
    pain: false,
  });
  await repos.strengthExercises.put({
    id: 'custom_cable_fly',
    name: 'Cable fly',
    focus: 'push',
    primaryMuscles: ['chest'],
    equipment: ['cable'],
    kind: 'isolation',
    incrementClass: 'upper_isolation',
    location: 'gym',
    failureSetMode: 'true',
    scheme: 'load',
    cues: ['Soft elbows.'],
    homeAlternatives: [],
    custom: true,
  });
  await repos.exerciseState.put({
    exerciseId: 'chest_press',
    load: 100,
    unit: 'lb',
    loadKg: 45.36,
    progress: 2,
    stallCount: 0,
    notes: 'Seat 4',
  });
  await repos.liftSessions.put({
    id: 'ls1',
    date: '2026-12-08',
    location: 'gym',
    focus: 'push',
    startedAt: '2026-12-08T09:00:00.000Z',
    endedAt: '2026-12-08T09:50:00.000Z',
    status: 'done',
    exercises: [{ exerciseId: 'chest_press', effort: 'solid' }],
  });
  await repos.liftSets.put({
    id: 'set1',
    sessionId: 'ls1',
    exerciseId: 'chest_press',
    order: 0,
    kind: 'working',
    reps: 10,
    load: 100,
    unit: 'lb',
    loadKg: 45.36,
    done: true,
  });
  await repos.weekPlans.put({
    weekStart: '2026-12-07',
    liftTarget: 3,
    days: [{ date: '2026-12-08', track: 'lift' }],
    pinned: [],
    blocked: [],
  });
  await repos.injuries.put({
    id: 'lift:bench_press',
    kind: 'lift',
    itemId: 'bench_press',
    flaggedOn: '2026-12-08',
    reviewOn: '2026-12-22',
  });
  await repos.liftSummaries.put({
    id: 'ls1:bench_press',
    sessionId: 'ls1',
    exerciseId: 'bench_press',
    date: '2025-01-08',
    startedAt: '2025-01-08T10:00:00.000Z',
    sets: [{ kind: 'working', reps: 8, loadKg: 60 }],
  });
  await repos.checkIns.put({
    id: 'c1',
    date: '2026-12-08',
    bands: [1, 1, 1, 1, 1, 1, 1],
    measurements: { unit: 'in', sitReach: 2.5 },
  });
}

beforeEach(clearAll);

describe('schema version 2', () => {
  it('reads a version 1 file by adding empty injuries and summaries', async () => {
    await seedOneRowEverywhere();
    const exported = JSON.parse(JSON.stringify(await exportBackup())) as {
      schemaVersion: number;
      data: Record<string, unknown>;
    };
    delete exported.data.injuries;
    delete exported.data.liftSummaries;
    exported.schemaVersion = 1;

    const parsed = parseBackup(exported);
    expect(parsed.schemaVersion).toBe(2);
    expect(parsed.data.injuries).toEqual([]);
    expect(parsed.data.liftSummaries).toEqual([]);
    expect(parsed.data.profile).toHaveLength(1);

    await clearAll();
    await applyImport(parsed, 'replace');
    expect(await db.profile.count()).toBe(1);
    expect(await db.injuries.count()).toBe(0);
  });

  it('upgrades a version 1 database in place and keeps its rows', async () => {
    const name = 'rangework-upgrade-test';
    const v1 = new Dexie(name);
    v1.version(1).stores({
      profile: 'id', settings: 'id', meta: 'id', stretchExercises: 'id', stretchRoutines: 'region',
      stretchSessions: 'id, date, region', stretchFeedback: 'id, week, region', strengthExercises: 'id',
      exerciseState: 'exerciseId', liftSessions: 'id, date, status', liftSets: 'id, sessionId, exerciseId',
      weekPlans: 'weekStart', checkIns: 'id, date',
    });
    await v1.table('liftSets').put({ id: 'x1', sessionId: 's1', exerciseId: 'e1', order: 0, kind: 'working', reps: 5, load: 100, unit: 'lb', loadKg: 45.36, done: true });
    await v1.table('checkIns').put({ id: 'c1', date: '2026-12-08', bands: [1, 1, 1, 1, 1, 1, 1], measurements: { unit: 'in' } });
    v1.close();

    const upgraded = new RangeworkDB(name);
    await upgraded.open();
    expect(await upgraded.checkIns.count()).toBe(1);
    expect(await upgraded.liftSets.where('sessionId').equals('s1').count()).toBe(1);
    expect(await upgraded.injuries.count()).toBe(0);
    await upgraded.liftSummaries.put({ id: 'a:b', sessionId: 'a', exerciseId: 'b', date: '2025-01-01', startedAt: '2025-01-01T10:00:00.000Z', sets: [] });
    expect(await upgraded.liftSummaries.count()).toBe(1);
    upgraded.close();
    await Dexie.delete(name);
  });
});

describe('schema version 2 edge cases', () => {
  it('rejects a version 2 file that lacks the injuries table', async () => {
    await seedOneRowEverywhere();
    const file = JSON.parse(JSON.stringify(await exportBackup())) as { data: Record<string, unknown> };
    delete file.data.injuries;
    expect(() => parseBackup(file)).toThrow(BackupError);
  });

  it('keeps injuries that a version 1 file already carries', async () => {
    await seedOneRowEverywhere();
    const file = JSON.parse(JSON.stringify(await exportBackup())) as { schemaVersion: number; data: Record<string, unknown[]> };
    file.schemaVersion = 1;
    expect(parseBackup(file).data.injuries).toHaveLength(1);
  });

  it('leaves local injuries and summaries alone when a version 1 file is merged', async () => {
    await seedOneRowEverywhere();
    const file = JSON.parse(JSON.stringify(await exportBackup())) as { schemaVersion: number; data: Record<string, unknown> };
    delete file.data.injuries;
    delete file.data.liftSummaries;
    file.schemaVersion = 1;
    await applyImport(parseBackup(file), 'merge');
    expect(await db.injuries.count()).toBe(1);
    expect(await db.liftSummaries.count()).toBe(1);
  });

  it('rejects bad injury and summary rows', () => {
    expect(injurySchema.safeParse({ id: 'arm:x', kind: 'lift', itemId: 'x', flaggedOn: '2026-12-08' }).success).toBe(false);
    expect(injurySchema.safeParse({ id: 'lift:x', kind: 'lift', itemId: 'x', flaggedOn: 'soon' }).success).toBe(false);
    const ok = { id: 's:e', sessionId: 's', exerciseId: 'e', date: '2025-01-01', startedAt: '2025-01-01T10:00:00.000Z', sets: [{ kind: 'working', reps: 5, loadKg: 50 }] };
    expect(liftSummarySchema.safeParse(ok).success).toBe(true);
    expect(liftSummarySchema.safeParse({ ...ok, id: 's:other' }).success).toBe(false);
    expect(liftSummarySchema.safeParse({ ...ok, sets: [{ kind: 'warmup', reps: 5, loadKg: 50 }] }).success).toBe(false);
    expect(liftSummarySchema.safeParse({ ...ok, sets: [{ kind: 'working', reps: -1, loadKg: 50 }] }).success).toBe(false);
  });
});

describe('backup round trip', () => {
  it('exports every table and imports it back unchanged', async () => {
    await seedOneRowEverywhere();
    const backup = await exportBackup(new Date('2026-12-08T12:00:00Z'));
    expect(backup.app).toBe('Rangework');
    expect(backup.schemaVersion).toBe(SCHEMA_VERSION);
    for (const name of TABLE_NAMES) expect(backup.data[name].length).toBeGreaterThan(0);

    // Through JSON, as a real file would travel.
    const reparsed = parseBackup(JSON.parse(JSON.stringify(backup)));
    await clearAll();
    await applyImport(reparsed, 'replace');

    const again = await exportBackup(new Date('2026-12-08T12:00:00Z'));
    expect(again.data).toEqual(backup.data);
  });

  it('does not record a backup date until the caller confirms the save', async () => {
    await exportBackup(new Date('2026-12-08T12:00:00Z'));
    expect((await getMeta()).lastBackupAt).toBeUndefined();
    await markBackedUp(new Date('2026-12-08T12:00:00Z'));
    expect((await getMeta()).lastBackupAt).toBe('2026-12-08T12:00:00.000Z');
  });

  it('reports row counts for the preview', async () => {
    await seedOneRowEverywhere();
    const preview = previewImport(await exportBackup());
    expect(preview.liftSets).toBe(1);
    expect(preview.stretchRoutines).toBe(1);
    expect(preview.profile).toBe(1);
  });
});

describe('import modes', () => {
  async function incoming(): Promise<Backup> {
    await seedOneRowEverywhere();
    const backup = await exportBackup();
    await clearAll();
    return backup;
  }

  it('replace removes rows that are not in the file', async () => {
    const backup = await incoming();
    await repos.liftSessions.put({
      id: 'old',
      date: '2026-01-01',
      location: 'home',
      focus: 'legs',
      startedAt: '2026-01-01T09:00:00.000Z',
      status: 'done',
      exercises: [],
    });
    await applyImport(backup, 'replace');
    expect(await repos.liftSessions.get('old')).toBeUndefined();
    expect(await repos.liftSessions.get('ls1')).toBeDefined();
  });

  it('merge keeps other rows and lets the file win on the same key', async () => {
    const backup = await incoming();
    await repos.liftSessions.put({
      id: 'old',
      date: '2026-01-01',
      location: 'home',
      focus: 'legs',
      startedAt: '2026-01-01T09:00:00.000Z',
      status: 'done',
      exercises: [],
    });
    await repos.exerciseState.put({
      exerciseId: 'chest_press',
      load: 50,
      unit: 'lb',
      loadKg: 22.7,
      progress: 0,
      stallCount: 1,
      notes: '',
    });
    await applyImport(backup, 'merge');
    expect(await repos.liftSessions.get('old')).toBeDefined();
    expect((await repos.exerciseState.get('chest_press'))?.load).toBe(100);
  });

  it('leaves data unchanged when a write fails', async () => {
    const backup = await incoming();
    await repos.liftSessions.put({
      id: 'keep',
      date: '2026-01-01',
      location: 'home',
      focus: 'legs',
      startedAt: '2026-01-01T09:00:00.000Z',
      status: 'done',
      exercises: [],
    });
    // A row with a missing key makes bulkPut throw partway through.
    const broken = structuredClone(backup);
    (broken.data.liftSets as unknown[]).push({ sessionId: 'x' });
    await expect(applyImport(broken, 'replace')).rejects.toThrow();
    expect(await repos.liftSessions.get('keep')).toBeDefined();
  });
});

describe('invalid backups', () => {
  async function valid() {
    await seedOneRowEverywhere();
    return JSON.parse(JSON.stringify(await exportBackup()));
  }

  it('names the section and row of a bad lift set', async () => {
    const raw = await valid();
    raw.data.liftSets[0].reps = 'ten';
    let error: unknown;
    try {
      parseBackup(raw);
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(BackupError);
    const err = error as BackupError;
    expect(err.sections).toEqual(['liftSets']);
    expect(err.message).toContain('liftSets');
    expect(err.message).toContain('[0].reps');
  });

  it('reports every bad section, not just the first', async () => {
    const raw = await valid();
    raw.data.checkIns[0].bands = [1, 2];
    raw.data.weekPlans[0].weekStart = 'monday';
    const err = (() => {
      try {
        parseBackup(raw);
      } catch (e) {
        return e as BackupError;
      }
    })();
    expect(err?.sections.sort()).toEqual(['checkIns', 'weekPlans']);
  });

  it('rejects a table that is not a list', async () => {
    const raw = await valid();
    raw.data.liftSets = { a: 1 };
    expect(() => parseBackup(raw)).toThrow(/liftSets.*list of rows/);
  });

  it('rejects a file from another app', () => {
    expect(() =>
      parseBackup({ app: 'Other', schemaVersion: 1, exportedAt: 'x', data: {} }),
    ).toThrow(/envelope/);
    expect(() => parseBackup('nope')).toThrow(/envelope/);
  });

  it('rejects a newer schema version', async () => {
    const raw = await valid();
    raw.schemaVersion = SCHEMA_VERSION + 1;
    expect(() => parseBackup(raw)).toThrow(/newer version/);
  });

  it('rejects a file that lacks a table, so replace cannot wipe it', async () => {
    const raw = await valid();
    delete raw.data.liftSets;
    let error: BackupError | undefined;
    try {
      parseBackup(raw);
    } catch (e) {
      error = e as BackupError;
    }
    expect(error?.sections).toEqual(['liftSets']);
    expect(error?.message).toContain('missing from the file');
  });

  it('accepts a complete file with empty tables', () => {
    const data = Object.fromEntries(TABLE_NAMES.map((t) => [t, []]));
    const backup = parseBackup({
      app: 'Rangework',
      schemaVersion: 1,
      exportedAt: '2026-12-08T00:00:00.000Z',
      data,
    });
    expect(Object.values(previewImport(backup)).every((n) => n === 0)).toBe(true);
  });

  it('rejects an unknown table', async () => {
    const raw = await valid();
    raw.data.liftSet = [];
    expect(() => parseBackup(raw)).toThrow(/liftSet.*unknown table/);
  });

  it('rejects dates that are not real days or times', async () => {
    const raw = await valid();
    raw.data.liftSessions[0].date = '2026-02-31';
    raw.data.liftSessions[0].startedAt = 'yesterday-ish';
    const err = (() => {
      try {
        parseBackup(raw);
      } catch (e) {
        return e as BackupError;
      }
    })();
    expect(err?.issues.map((i) => i.path).sort()).toEqual(['[0].date', '[0].startedAt']);
  });

  it('requires loadKg to be present and to match the load', async () => {
    const raw = await valid();
    delete raw.data.exerciseState[0].loadKg;
    raw.data.liftSets[0].loadKg = 100;
    const err = (() => {
      try {
        parseBackup(raw);
      } catch (e) {
        return e as BackupError;
      }
    })();
    expect(err?.sections.sort()).toEqual(['exerciseState', 'liftSets']);
    expect(err?.message).toContain('loadKg');
  });

  it('accepts a kg load that equals its canonical value', async () => {
    const raw = await valid();
    raw.data.liftSets[0].unit = 'kg';
    raw.data.liftSets[0].load = 60;
    raw.data.liftSets[0].loadKg = 60;
    expect(() => parseBackup(raw)).not.toThrow();
  });

  it('checks rows again on apply, so a caller that skips parse cannot write bad data', async () => {
    await seedOneRowEverywhere();
    const backup = await exportBackup();
    const bad = structuredClone(backup);
    bad.data.liftSets[0].reps = -3;
    await expect(applyImport(bad, 'replace')).rejects.toThrow(/liftSets/);
    expect(await repos.liftSets.get('set1')).toBeDefined();
  });
});

describe('settings defaults', () => {
  it('returns defaults with lb units when nothing is saved', async () => {
    const s = await getSettings();
    expect(s.units).toBe('lb');
    expect(s.weekStart).toBe('monday');
  });
});
