import { db } from './db';
import { draftToRows, type OnboardingDraft } from '../domain/onboarding';
import { todayISO } from '../domain/dates';
import { metaSchema, profileSchema, settingsSchema } from './schemas';
import { requestPersistence } from './storage';

/**
 * Writes profile, settings and meta in one transaction, then asks for persistent storage.
 * Returns false and changes nothing when onboarding was already completed.
 * The flow can start its bands from `meta.importedBands`, but the answers it writes win.
 */
export async function completeOnboarding(
  draft: OnboardingDraft,
  now: Date = new Date(),
): Promise<boolean> {
  const rows = draftToRows(draft, todayISO(now), now.toISOString());
  const profile = profileSchema.parse(rows.profile);
  const settings = settingsSchema.parse(rows.settings);

  const written = await db.transaction(
    'rw',
    db.profile,
    db.settings,
    db.meta,
    async () => {
      const existing = await db.meta.get('app');
      if (existing?.onboardedAt) return false;
      // Keep fields set earlier, such as a start date from an imported Kick Range file.
      const meta = metaSchema.parse({
        ...rows.meta,
        ...(existing?.stretchStartDate
          ? { stretchStartDate: existing.stretchStartDate }
          : {}),
        ...(existing?.lastBackupAt ? { lastBackupAt: existing.lastBackupAt } : {}),
      });
      await db.profile.put(profile);
      await db.settings.put(settings);
      await db.meta.put(meta);
      return true;
    },
  );

  if (written) await requestPersistence(now);
  return written;
}
