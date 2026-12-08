import { db } from './db';

/** Deletes every row in every table. The app shows onboarding again afterward. */
export async function resetApp(): Promise<void> {
  await db.transaction('rw', db.tables, async () => {
    for (const table of db.tables) await table.clear();
  });
}
