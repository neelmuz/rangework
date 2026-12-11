import { db } from './db';
import { STRENGTH_EXERCISES, seedStretches } from './seed';
import { injurySchema, type Injury } from './schemas';
import { addDays, todayISO } from '../domain/dates';

// Injury writes. Reads come from live queries in the UI (see useInjuries in ui/hooks.ts).

/** Days until a flagged item is reviewed when the user turns the flag on. */
export const DEFAULT_REVIEW_DAYS = 28;

export const injuryId = (kind: Injury['kind'], itemId: string): string => `${kind}:${itemId}`;

/** Turns a flag on with a review date four weeks out, or off. Safe to repeat. */
export async function setInjured(
  kind: Injury['kind'],
  itemId: string,
  on: boolean,
  today: string = todayISO(),
): Promise<void> {
  const id = injuryId(kind, itemId);
  if (!on) {
    await db.injuries.delete(id);
    return;
  }
  await db.transaction('rw', db.injuries, async () => {
    if (await db.injuries.get(id)) return;
    await db.injuries.put(
      injurySchema.parse({
        id,
        kind,
        itemId,
        flaggedOn: today,
        reviewOn: addDays(today, DEFAULT_REVIEW_DAYS),
      }),
    );
  });
}

/** Sets or removes the review date. An empty date means no check-in. */
export async function setReviewDate(id: string, reviewOn: string | undefined): Promise<void> {
  await db.transaction('rw', db.injuries, async () => {
    const row = await db.injuries.get(id);
    if (!row) return;
    const next: Injury = { ...row };
    if (reviewOn) next.reviewOn = reviewOn;
    else delete next.reviewOn;
    await db.injuries.put(injurySchema.parse(next));
  });
}

const LIFT_NAMES = new Map(STRENGTH_EXERCISES.map((e) => [e.id, e.name]));
const STRETCH_NAMES = new Map(seedStretches().map((s) => [s.id, s.name]));

/** The display name of a flagged item, from the seeds or the user's custom items. */
export function injuryName(
  injury: Pick<Injury, 'kind' | 'itemId'>,
  custom: { lifts: ReadonlyArray<{ id: string; name: string }>; stretches: ReadonlyArray<{ id: string; name: string }> },
): string {
  const { kind, itemId } = injury;
  return (
    (kind === 'lift'
      ? (LIFT_NAMES.get(itemId) ?? custom.lifts.find((c) => c.id === itemId)?.name)
      : (STRETCH_NAMES.get(itemId) ?? custom.stretches.find((c) => c.id === itemId)?.name)) ?? itemId
  );
}

/** The ids of the flagged stretches, for the stretch plans. */
export async function loadStretchFlags(): Promise<Set<string>> {
  const rows = await db.injuries.where('kind').equals('stretch').toArray();
  return new Set(rows.map((r) => r.itemId));
}

export const clearInjury = (id: string): Promise<void> => db.injuries.delete(id);
