import { DEFAULT_SETTINGS } from '../config/app';
import { DEFAULT_PROGRAM } from '../config/program';
import { db } from './db';
import { applyImport, exportBackup, parseBackup } from './backup';
import { getSettings, saveSettings } from './repos';
import { TABLE_NAMES, exerciseStateSchema, settingsSchema } from './schemas';

const oldSettings = {
  id: 'app',
  theme: 'dark',
  units: 'kg',
  weekStart: 'monday',
  autoAdvance: true,
  sound: false,
  vibration: true,
};

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe('program settings', () => {
  it('fills in the owner program for a settings row saved before it existed', () => {
    const parsed = settingsSchema.parse(oldSettings);
    expect(parsed.program).toEqual(DEFAULT_PROGRAM);
    expect(parsed.program.phases.map((p) => `${p.sets}x${p.reps}`)).toEqual([
      '5x10',
      '4x8',
      '5x5',
    ]);
    expect(parsed.program.failureFrequency).toBe('every_other');
  });

  it('gives each parse its own copy, so editing one cannot change the default', () => {
    const a = settingsSchema.parse(oldSettings);
    a.program.phases[0].reps = 99;
    a.program.restSec.early = 1;
    expect(settingsSchema.parse(oldSettings).program).toEqual(DEFAULT_PROGRAM);
    expect(DEFAULT_PROGRAM.phases[0].reps).toBe(10);
  });

  it('keeps a program the user edited', async () => {
    const program = {
      ...DEFAULT_PROGRAM,
      failureFrequency: 'off' as const,
      exercisesPerSession: 3 as const,
      phases: [
        { sets: 3, reps: 12, weeks: 1 },
        { sets: 4, reps: 8, weeks: 4 },
        { sets: 5, reps: 5 },
      ] as typeof DEFAULT_PROGRAM.phases,
    };
    await saveSettings({ program });
    expect((await getSettings()).program).toEqual(program);
  });

  it('is part of the default settings', () => {
    expect(DEFAULT_SETTINGS.program).toEqual(DEFAULT_PROGRAM);
  });

  it.each([
    [
      'too few phases',
      (p: typeof DEFAULT_PROGRAM) => ({ ...p, phases: p.phases.slice(0, 2) }),
    ],
    [
      'zero sets',
      (p: typeof DEFAULT_PROGRAM) => ({
        ...p,
        phases: [{ ...p.phases[0], sets: 0 }, p.phases[1], p.phases[2]],
      }),
    ],
    [
      'a fraction of a rep',
      (p: typeof DEFAULT_PROGRAM) => ({
        ...p,
        phases: [{ ...p.phases[0], reps: 7.5 }, p.phases[1], p.phases[2]],
      }),
    ],
    [
      '5 exercises per session',
      (p: typeof DEFAULT_PROGRAM) => ({ ...p, exercisesPerSession: 5 }),
    ],
    [
      'an unknown failure frequency',
      (p: typeof DEFAULT_PROGRAM) => ({ ...p, failureFrequency: 'daily' }),
    ],
    [
      'a phase jump factor below 1',
      (p: typeof DEFAULT_PROGRAM) => ({
        ...p,
        phaseJump: { ...p.phaseJump, toPhase2: 0.9 },
      }),
    ],
    [
      'a phase jump factor above 2',
      (p: typeof DEFAULT_PROGRAM) => ({
        ...p,
        phaseJump: { ...p.phaseJump, toPhase3: 3 },
      }),
    ],
    [
      'negative rest',
      (p: typeof DEFAULT_PROGRAM) => ({ ...p, restSec: { ...p.restSec, early: -1 } }),
    ],
  ])('rejects %s', (_label, change) => {
    const bad = { ...oldSettings, program: change(structuredClone(DEFAULT_PROGRAM)) };
    expect(() => settingsSchema.parse(bad)).toThrow();
  });

  it('survives a backup round trip and an older backup without a program', async () => {
    await saveSettings({ units: 'kg' });
    const backup = await exportBackup();
    expect(backup.data.settings[0].program).toEqual(DEFAULT_PROGRAM);

    // An older file: the settings row has no program field.
    const old = JSON.parse(JSON.stringify(backup));
    delete old.data.settings[0].program;
    const parsed = parseBackup(old);
    await applyImport(parsed, 'replace');
    expect((await getSettings()).program).toEqual(DEFAULT_PROGRAM);
    expect(TABLE_NAMES).toContain('exerciseState');
  });
});

describe('exercise state', () => {
  const base = {
    exerciseId: 'chest_press',
    unit: 'lb',
    load: 130,
    loadKg: 58.97,
    progress: 0,
    stallCount: 0,
    notes: '',
  };

  it('still accepts a row saved before the phase and last load fields existed', () => {
    expect(() => exerciseStateSchema.parse(base)).not.toThrow();
  });

  it('accepts the phase and the last working load', () => {
    const row = exerciseStateSchema.parse({ ...base, phase: 2, lastWorkingLoad: 125 });
    expect(row).toMatchObject({ phase: 2, lastWorkingLoad: 125 });
  });

  it('rejects a phase of 0 and a negative last load', () => {
    expect(() => exerciseStateSchema.parse({ ...base, phase: 0 })).toThrow();
    expect(() => exerciseStateSchema.parse({ ...base, lastWorkingLoad: -5 })).toThrow();
  });
});
