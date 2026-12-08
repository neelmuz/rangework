import { getMeta, setMeta } from './repos';

/**
 * Asks the browser to keep this app's data. Runs once: the first call stores a flag in meta
 * and later calls return without asking again. Returns true when the browser granted it.
 */
export async function requestPersistence(now: Date = new Date()): Promise<boolean> {
  const storage = typeof navigator === 'undefined' ? undefined : navigator.storage;
  if (!storage || typeof storage.persist !== 'function') return false;

  const meta = await getMeta();
  if (meta.persistAskedAt) return storage.persisted ? await storage.persisted() : false;

  let granted: boolean;
  try {
    granted = await storage.persist();
  } catch {
    granted = false;
  }
  await setMeta({ persistAskedAt: now.toISOString() });
  return granted;
}
