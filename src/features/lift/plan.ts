import { LADDERS } from '../../data/seed';
import {
  catalogOf,
  detailsOf,
  engineContext,
  lastDoneByExercise,
  liftWeek,
  progressById,
  type LiftData,
} from '../../data/liftContext';
import type { PickExercise, Focus } from '../../domain/strength/picker';
import { pickExercises, pickFinisher } from '../../domain/strength/picker';
import { SUBGROUPS, type MuscleGroupKey } from '../../domain/strength/muscles';
import {
  prescribe,
  withWarmups,
  type Prescription,
} from '../../domain/strength/prescription';

export interface PlannedExercise {
  exercise: PickExercise;
  name: string;
  prescription: Prescription;
  /** Ladder level name, for bodyweight ladder work. */
  ladderName?: string;
}

const MAX_PICKS = 999;

/** Ids of the exercises the user flagged as an injury. */
export const injuredLifts = (data: LiftData): ReadonlySet<string> =>
  new Set((data.injuries ?? []).filter((i) => i.kind === 'lift').map((i) => i.itemId));

function pickInput(
  data: LiftData,
  focus: Focus,
  location: 'gym' | 'home',
  count: number,
  groups?: readonly MuscleGroupKey[],
) {
  return {
    focus,
    groups,
    location,
    count,
    catalog: catalogOf(data.custom),
    equipmentKeys: data.profile.equipment.keys,
    lastDone: lastDoneByExercise(data.sessions, data.sets),
    favorites: new Set(data.settings.favoriteExercises),
    hidden: new Set(data.settings.hiddenExercises),
    injured: injuredLifts(data),
  };
}

/**
 * The exercises proposed for a focus and place. `groups` narrows or widens the pool to chosen
 * muscle groups. `finisher` appends a short core finisher.
 */
export function proposeExercises(
  data: LiftData,
  focus: Focus,
  location: 'gym' | 'home',
  groups?: readonly MuscleGroupKey[],
  finisher = false,
): PickExercise[] {
  const main = pickExercises(
    pickInput(data, focus, location, data.settings.program.exercisesPerSession, groups),
  );
  if (!finisher) return main;
  const input = pickInput(data, 'core', location, 0);
  return [...main, ...pickFinisher(input, new Set(main.map((e) => e.id)))];
}

/** Everything that could be added or swapped in, best choice first. */
export function candidateExercises(
  data: LiftData,
  focus: Focus,
  location: 'gym' | 'home',
  exclude: ReadonlySet<string>,
  groups?: readonly MuscleGroupKey[],
): PickExercise[] {
  return pickExercises(pickInput(data, focus, location, MAX_PICKS, groups)).filter(
    (e) => !exclude.has(e.id),
  );
}

/**
 * Every exercise of any focus that fits this place, for a swap. Favorites come first, then the
 * order of each focus. Hidden exercises are left out by the picker.
 */
export function swapPool(
  data: LiftData,
  location: 'gym' | 'home',
  exclude: ReadonlySet<string>,
): PickExercise[] {
  const favorites = new Set(data.settings.favoriteExercises);
  const all = SUBGROUPS.flatMap((f) => candidateExercises(data, f, location, exclude));
  // An exercise belongs to one focus, but a custom one might repeat. Keep the first.
  const seen = new Set<string>();
  const unique = all.filter((e) => !seen.has(e.id) && !!seen.add(e.id));
  return unique.sort(
    (a, b) => Number(!favorites.has(a.id)) - Number(!favorites.has(b.id)),
  );
}

/**
 * Prescriptions for a list of exercises on a date, with the phase 3 warm-up ramp on the first
 * compound. Reads the saved state, so it shows what the next session will really ask for.
 */
export function planExercises(
  data: LiftData,
  exercises: PickExercise[],
  today: string,
): PlannedExercise[] {
  const week = liftWeek(data.meta, today, data.settings.weekStart);
  const ctx = { ...engineContext(data), week };
  const states = progressById(data.states);
  const names = detailsOf(data.custom);
  const items = exercises.map((exercise) => ({
    exercise,
    prescription: prescribe(exercise, states[exercise.id], ctx),
  }));
  const withW = withWarmups(items, ctx);
  return items.map((item, i) => {
    const level = withW[i].ladderLevel;
    const key = item.exercise.ladder;
    return {
      exercise: item.exercise,
      name: names[item.exercise.id]?.name ?? item.exercise.id,
      prescription: withW[i],
      ladderName:
        key && level ? LADDERS[key]?.find((l) => l.level === level)?.name : undefined,
    };
  });
}
