import { INCREMENT_CLASSES } from '../domain/units';
import { db } from './db';
import { getSettings, saveSettings } from './repos';
import { strengthExerciseSchema, type StrengthExercise } from './schemas';

export interface CustomStrengthInput {
  /** Set when editing. A new exercise gets an id made from its name. */
  id?: string;
  name: string;
  focus: StrengthExercise['focus'];
  primaryMuscles: string[];
  equipment: string[];
  kind: StrengthExercise['kind'];
  incrementClass: (typeof INCREMENT_CLASSES)[number];
  location: StrengthExercise['location'];
  /** Load is weight lifted. Reps is bodyweight reps. */
  scheme: 'load' | 'reps';
  cues: string[];
}

export type CustomStrengthResult =
  { ok: true; value: StrengthExercise } | { ok: false; errors: Record<string, string> };

const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);

/** Checks a custom exercise and builds the row. Nothing is written. */
export function checkCustomStrength(
  input: CustomStrengthInput,
  taken: ReadonlySet<string> = new Set(),
): CustomStrengthResult {
  const errors: Record<string, string> = {};
  const name = input.name.trim();
  if (!name) errors.name = 'Enter a name.';
  if (input.primaryMuscles.length === 0)
    errors.primaryMuscles = 'Pick at least one muscle.';
  if (input.equipment.length === 0)
    errors.equipment = 'Pick the equipment, or bodyweight.';
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const id =
    input.id ??
    `custom-${slug(name) || 'exercise'}-${Math.random().toString(36).slice(2, 6)}`;
  if (!input.id && taken.has(id)) return { ok: false, errors: { form: 'Try again.' } };
  const parsed = strengthExerciseSchema.safeParse({
    id,
    name,
    focus: input.focus,
    primaryMuscles: input.primaryMuscles,
    equipment: input.equipment,
    kind: input.kind,
    incrementClass: input.incrementClass,
    location: input.location,
    // A true failure set needs a load to be safe. Rep work stops at good form.
    failureSetMode: input.scheme === 'load' ? 'true' : 'technical',
    scheme: input.scheme,
    cues: input.cues.map((c) => c.trim()).filter(Boolean),
    homeAlternatives: [],
    custom: true,
  });
  if (!parsed.success) return { ok: false, errors: { form: 'Check the fields.' } };
  return { ok: true, value: parsed.data };
}

export async function saveCustomStrength(
  input: CustomStrengthInput,
): Promise<CustomStrengthResult> {
  const taken = new Set((await db.strengthExercises.toArray()).map((e) => e.id));
  const result = checkCustomStrength(input, taken);
  if (!result.ok) return result;
  const before = input.id ? await db.strengthExercises.get(input.id) : undefined;
  // The form does not edit these, so an edit keeps them.
  const value = before
    ? {
        ...result.value,
        homeAlternatives: before.homeAlternatives,
        ladder: before.ladder,
      }
    : result.value;
  await db.transaction('rw', db.strengthExercises, db.exerciseState, async () => {
    await db.strengthExercises.put(value);
    // Stored load or reps progress does not fit a different way of tracking, so it starts over.
    if (
      before &&
      (before.scheme !== value.scheme || before.incrementClass !== value.incrementClass)
    ) {
      await db.exerciseState.delete(value.id);
    }
  });
  return { ok: true, value };
}

/**
 * Deletes a custom exercise, its stored progress, and its place on the favorite and hidden
 * lists. Finished sessions keep their sets and show the id where the name was. Not allowed
 * while a session in progress uses it.
 */
export async function deleteCustomStrength(id: string): Promise<void> {
  await db.transaction(
    'rw',
    db.strengthExercises,
    db.exerciseState,
    db.liftSessions,
    db.settings,
    async () => {
      const active = await db.liftSessions.where('status').equals('active').toArray();
      if (active.some((s) => s.exercises.some((e) => e.exerciseId === id))) {
        throw new Error('Finish or discard the session in progress first.');
      }
      await db.strengthExercises.delete(id);
      await db.exerciseState.delete(id);
      const s = await getSettings();
      await saveSettings({
        favoriteExercises: s.favoriteExercises.filter((x) => x !== id),
        hiddenExercises: s.hiddenExercises.filter((x) => x !== id),
      });
    },
  );
}

/** Adds or removes an id from the favorite list, from the latest stored list. */
export async function toggleFavorite(id: string): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const list = (await getSettings()).favoriteExercises;
    await saveSettings({
      favoriteExercises: list.includes(id) ? list.filter((x) => x !== id) : [...list, id],
    });
  });
}

/** Adds or removes an id from the hidden list, from the latest stored list. */
export async function toggleHidden(id: string): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const list = (await getSettings()).hiddenExercises;
    await saveSettings({
      hiddenExercises: list.includes(id) ? list.filter((x) => x !== id) : [...list, id],
    });
  });
}
