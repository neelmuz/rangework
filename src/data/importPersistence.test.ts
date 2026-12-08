import { db } from './db';
import { applyImport, parseBackup } from './backup';
import { getMeta } from './repos';
import { TABLE_NAMES } from './schemas';
import fixture from './__fixtures__/kick-range-1.2.json';

const FILE_ASKED = '2025-05-05T00:00:00.000Z';
const LOCAL_ASKED = '2026-01-01T00:00:00.000Z';

function backupWithMeta(meta: Record<string, unknown>) {
  const data = Object.fromEntries(TABLE_NAMES.map((t) => [t, [] as unknown[]]));
  data.meta = [{ id: 'app', schemaVersion: 1, ...meta }];
  return {
    app: 'Rangework',
    schemaVersion: 1,
    exportedAt: '2026-12-08T00:00:00.000Z',
    data,
  };
}

function mockStorage() {
  const persist = vi.fn(async () => true);
  Object.defineProperty(navigator, 'storage', {
    configurable: true,
    value: { persist, persisted: async () => true },
  });
  return persist;
}

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

afterEach(() => {
  Reflect.deleteProperty(navigator, 'storage');
});

describe('restoring a backup', () => {
  it('asks the browser to keep the data and ignores the file persist flag', async () => {
    const persist = mockStorage();
    const raw = backupWithMeta({
      onboardedAt: '2026-12-01T00:00:00.000Z',
      persistAskedAt: FILE_ASKED,
    });
    await applyImport(parseBackup(raw), 'replace');

    expect(persist).toHaveBeenCalledTimes(1);
    const meta = await getMeta();
    expect(meta.onboardedAt).toBe('2026-12-01T00:00:00.000Z');
    // The flag now records this device's ask, not the file's.
    expect(meta.persistAskedAt).toBeDefined();
    expect(meta.persistAskedAt).not.toBe(FILE_ASKED);
  });

  it('keeps the local flag and does not ask again on a device that was asked before', async () => {
    const persist = mockStorage();
    await db.meta.put({ id: 'app', schemaVersion: 1, persistAskedAt: LOCAL_ASKED });
    const raw = backupWithMeta({
      onboardedAt: '2026-12-01T00:00:00.000Z',
      persistAskedAt: FILE_ASKED,
    });
    await applyImport(parseBackup(raw), 'replace');
    await applyImport(parseBackup(raw), 'merge');

    expect(persist).not.toHaveBeenCalled();
    expect((await getMeta()).persistAskedAt).toBe(LOCAL_ASKED);
  });

  it('does not ask for a file that has not finished onboarding', async () => {
    const persist = mockStorage();
    await applyImport(parseBackup(backupWithMeta({})), 'replace');
    expect(persist).not.toHaveBeenCalled();
  });

  it('does not ask after a Kick Range import into a fresh install', async () => {
    const persist = mockStorage();
    await applyImport(parseBackup(structuredClone(fixture)), 'merge');
    expect(persist).not.toHaveBeenCalled();
  });

  it('survives a browser without the storage API', async () => {
    const raw = backupWithMeta({ onboardedAt: '2026-12-01T00:00:00.000Z' });
    await expect(applyImport(parseBackup(raw), 'replace')).resolves.toBeUndefined();
  });
});
