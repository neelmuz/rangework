import { db } from './db';
import { completeOnboarding } from './onboarding';
import { requestPersistence } from './storage';
import { resetApp } from './reset';
import {
  getMeta,
  getProfile,
  getSettings,
  saveSettings,
  setMeta,
  updateProfile,
} from './repos';
import { settingsSchema } from './schemas';
import { defaultDraft } from '../domain/onboarding';
import { DEFAULT_SETTINGS } from '../config/app';

const NOW = new Date(2026, 11, 8, 9, 30); // local 2026-12-08

function mockStorage(persist: () => Promise<boolean>, persisted = async () => false) {
  Object.defineProperty(navigator, 'storage', {
    configurable: true,
    value: { persist: vi.fn(persist), persisted: vi.fn(persisted) },
  });
  return (navigator.storage as unknown as { persist: ReturnType<typeof vi.fn> }).persist;
}

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

afterEach(() => {
  Reflect.deleteProperty(navigator, 'storage');
});

describe('completeOnboarding', () => {
  it('writes profile, settings and meta once', async () => {
    mockStorage(async () => true);
    const draft = { ...defaultDraft(), units: 'kg' as const, liftTarget: 4 };
    expect(await completeOnboarding(draft, NOW)).toBe(true);

    expect((await db.profile.get('me'))?.liftTarget).toBe(4);
    expect((await getSettings()).units).toBe('kg');
    const meta = await getMeta();
    expect(meta.onboardedAt).toBe(NOW.toISOString());
    expect(meta.programStartDate).toBe('2026-12-08');
  });

  it('does nothing the second time', async () => {
    const persist = mockStorage(async () => true);
    await completeOnboarding(defaultDraft(), NOW);
    const second = await completeOnboarding(
      { ...defaultDraft(), liftTarget: 6, units: 'kg' },
      NOW,
    );
    expect(second).toBe(false);
    expect((await db.profile.get('me'))?.liftTarget).toBe(3);
    expect((await getSettings()).units).toBe('lb');
    expect(persist).toHaveBeenCalledTimes(1);
  });

  it('keeps a start date and backup date that were set before onboarding', async () => {
    mockStorage(async () => true);
    await setMeta({
      stretchStartDate: '2026-01-05',
      lastBackupAt: '2026-12-01T00:00:00.000Z',
    });
    await completeOnboarding(defaultDraft(), NOW);
    const meta = await getMeta();
    expect(meta.stretchStartDate).toBe('2026-01-05');
    expect(meta.lastBackupAt).toBe('2026-12-01T00:00:00.000Z');
    expect(meta.onboardedAt).toBeDefined();
  });

  it('runs again after a reset', async () => {
    mockStorage(async () => true);
    await completeOnboarding(defaultDraft(), NOW);
    await resetApp();
    expect(await completeOnboarding({ ...defaultDraft(), liftTarget: 2 }, NOW)).toBe(
      true,
    );
    expect((await db.profile.get('me'))?.liftTarget).toBe(2);
  });
});

describe('requestPersistence', () => {
  it('asks the browser once and remembers that it asked', async () => {
    const persist = mockStorage(async () => true);
    expect(await requestPersistence(NOW)).toBe(true);
    await requestPersistence(NOW);
    await requestPersistence(NOW);
    expect(persist).toHaveBeenCalledTimes(1);
    expect((await getMeta()).persistAskedAt).toBe(NOW.toISOString());
  });

  it('records a refusal without asking again', async () => {
    const persist = mockStorage(async () => false);
    expect(await requestPersistence(NOW)).toBe(false);
    await requestPersistence(NOW);
    expect(persist).toHaveBeenCalledTimes(1);
  });

  it('survives a browser without the storage API', async () => {
    Object.defineProperty(navigator, 'storage', { configurable: true, value: undefined });
    expect(await requestPersistence(NOW)).toBe(false);
  });

  it('survives persist() throwing', async () => {
    mockStorage(async () => {
      throw new Error('blocked');
    });
    expect(await requestPersistence(NOW)).toBe(false);
    expect((await getMeta()).persistAskedAt).toBeDefined();
  });
});

describe('settings defaults', () => {
  it('fills the newer fields when an older row lacks them', () => {
    const old = {
      id: 'app',
      theme: 'dark',
      units: 'kg',
      weekStart: 'monday',
      autoAdvance: true,
      sound: false,
      vibration: true,
    };
    const parsed = settingsSchema.parse(old);
    expect(parsed.increments).toEqual(DEFAULT_SETTINGS.increments);
    expect(parsed.stretchWarmupSec).toBe(300);
    expect(parsed.defaultHoldSec).toBe(30);
    expect(parsed.backupReminderDays).toBe(14);
    expect(parsed.sound).toBe(false);
  });

  it('rejects a zero increment', () => {
    const bad = {
      id: 'app',
      theme: 'system',
      units: 'lb',
      weekStart: 'monday',
      autoAdvance: true,
      sound: true,
      vibration: true,
      increments: {
        ...DEFAULT_SETTINGS.increments,
        lb: { lower_compound: 0, upper_compound: 5, isolation: 5 },
      },
    };
    expect(() => settingsSchema.parse(bad)).toThrow();
  });
});

describe('resetApp', () => {
  it('empties every table', async () => {
    mockStorage(async () => true);
    await completeOnboarding(defaultDraft(), NOW);
    await db.liftSessions.put({
      id: 'x',
      date: '2026-12-08',
      location: 'gym',
      focus: 'push',
      startedAt: '2026-12-08T09:00:00.000Z',
      status: 'done',
      exercises: [],
    });
    await resetApp();
    for (const table of db.tables) expect(await table.count()).toBe(0);
  });
});

describe('concurrent saves', () => {
  it('keeps every change when settings, profile and meta are saved at the same time', async () => {
    mockStorage(async () => true);
    await completeOnboarding(defaultDraft(), NOW);
    await Promise.all([
      saveSettings({ units: 'kg' }),
      saveSettings({ weekStart: 'sunday' }),
      saveSettings({ sound: false }),
      updateProfile({ liftTarget: 5 }),
      updateProfile({ stretchTarget: 4 }),
      setMeta({ lastBackupAt: '2026-12-08T10:00:00.000Z' }),
      setMeta({ stretchStartDate: '2026-12-01' }),
    ]);
    const s = await getSettings();
    expect([s.units, s.weekStart, s.sound]).toEqual(['kg', 'sunday', false]);
    const p = await getProfile();
    expect([p.liftTarget, p.stretchTarget]).toEqual([5, 4]);
    const m = await getMeta();
    expect([m.lastBackupAt, m.stretchStartDate]).toEqual([
      '2026-12-08T10:00:00.000Z',
      '2026-12-01',
    ]);
  });
});

describe('updateProfile with a function', () => {
  it('builds each change from the stored row, so quick edits stack', async () => {
    mockStorage(async () => true);
    await completeOnboarding(defaultDraft(), NOW);
    await Promise.all([
      updateProfile((p) => ({
        equipment: { ...p.equipment, keys: [...p.equipment.keys, 'bench'] },
      })),
      updateProfile((p) => ({
        equipment: { ...p.equipment, keys: [...p.equipment.keys, 'bands'] },
      })),
      updateProfile((p) => ({ liftTarget: p.liftTarget + 1 })),
      updateProfile((p) => ({ liftTarget: p.liftTarget + 1 })),
    ]);
    const profile = await getProfile();
    expect([...profile.equipment.keys].sort()).toEqual(['bands', 'bench']);
    expect(profile.liftTarget).toBe(5);
  });
});
