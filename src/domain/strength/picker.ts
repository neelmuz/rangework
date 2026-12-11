import type { StrengthExerciseInfo } from './types';
import { groupOfMuscle, type MuscleGroupKey, type Subgroup } from './muscles';

export type Focus = Subgroup;

/** An exercise the picker can choose. A seed or custom exercise fits. */
export interface PickExercise extends StrengthExerciseInfo {
  focus: Focus;
  /** The main muscle comes first. It decides the muscle group. */
  primaryMuscles: readonly string[];
  location: 'gym' | 'home' | 'both';
  /** Home swaps for a gym exercise, in order of preference. */
  homeAlternatives: readonly string[];
}

export interface PickInput {
  focus: Focus;
  /**
   * Muscle groups to train, from any subgroup. When given, they replace the focus as the pool,
   * and each group gets at least one exercise while there is room.
   */
  groups?: readonly MuscleGroupKey[];
  location: 'gym' | 'home';
  /** How many exercises to propose, 3 or 4. */
  count: number;
  catalog: readonly PickExercise[];
  /** Home equipment the user ticked. Bodyweight is always available. Used at home only. */
  equipmentKeys?: readonly string[];
  favorites?: ReadonlySet<string>;
  hidden?: ReadonlySet<string>;
  /**
   * Flagged exercises. Each is left out when another exercise of its muscle group is in the
   * pool, and kept (to be scaled) when it is the only one.
   */
  injured?: ReadonlySet<string>;
  /** The latest date each exercise was done, as YYYY-MM-DD. */
  lastDone: Readonly<Record<string, string>>;
}

/**
 * A home exercise needs every piece of equipment it lists. Bodyweight needs nothing.
 * (At the gym everything is there, so no check is made.)
 */
export function equipmentFits(
  exercise: Pick<StrengthExerciseInfo, 'equipment'>,
  available: ReadonlySet<string>,
): boolean {
  return exercise.equipment.every((e) => e === 'bodyweight' || available.has(e));
}

interface Entry {
  exercise: PickExercise;
  /** Latest date this slot was done. Empty means never. */
  recency: string;
  /** Position in the catalog, to keep the order steady. */
  order: number;
}

const newest = (dates: string[]) => dates.reduce((a, b) => (b > a ? b : a), '');

/** Drops flagged entries that have an unflagged entry of the same muscle group in the pool. */
function withoutInjured(
  pool: Entry[],
  injured: ReadonlySet<string> | undefined,
): { kept: Entry[]; dropped: Entry[] } {
  if (!injured || injured.size === 0) return { kept: pool, dropped: [] };
  const groupOfEntry = (e: Entry) => groupOfMuscle(e.exercise.primaryMuscles[0]);
  const healthy = new Set(
    pool.filter((e) => !injured.has(e.exercise.id)).map(groupOfEntry),
  );
  const drops = (e: Entry) => injured.has(e.exercise.id) && healthy.has(groupOfEntry(e));
  return { kept: pool.filter((e) => !drops(e)), dropped: pool.filter(drops) };
}

/**
 * Proposes exercises for a session (SPEC 7.1, TRAINING_RULES 4.1 and 6.4).
 *
 * Gym: exercises of the focus, favorites first, then the one done least recently. At home:
 * each gym exercise of the focus is mapped to its first alternative that fits the equipment
 * and is not hidden. A slot with no fit is dropped, and the next slot is used instead. Home
 * exercises that no gym exercise points to (custom ones) join the pool.
 *
 * About half the picks are compounds (at least `ceil(count / 2)` when they exist), then
 * isolation, and the result lists compounds before isolation.
 */
export function pickExercises(input: PickInput): PickExercise[] {
  const { focus, location, count, catalog } = input;
  const favorites = input.favorites ?? new Set<string>();
  const hidden = input.hidden ?? new Set<string>();
  const done = (id: string) => input.lastDone[id] ?? '';
  const order = new Map(catalog.map((e, i) => [e.id, i]));
  const byId = new Map(catalog.map((e) => [e.id, e]));
  const groups = input.groups ? new Set(input.groups) : undefined;
  const inScope = (e: PickExercise) =>
    groups ? groups.has(groupOfMuscle(e.primaryMuscles[0])!) : e.focus === focus;

  let pool: Entry[] = [];
  if (location === 'gym') {
    pool = catalog
      .filter((e) => inScope(e) && e.location !== 'home' && !hidden.has(e.id))
      .map((e) => ({ exercise: e, recency: done(e.id), order: order.get(e.id)! }));
  } else {
    const available = new Set<string>([...(input.equipmentKeys ?? []), 'bodyweight']);
    const slots = catalog.filter((e) => inScope(e) && e.location !== 'home');
    const slotRecency = (slot: PickExercise) =>
      newest([slot.id, ...slot.homeAlternatives].map(done));
    const ranked = [...slots].sort(
      (a, b) =>
        slotRecency(a).localeCompare(slotRecency(b)) ||
        order.get(a.id)! - order.get(b.id)!,
    );

    const used = new Set<string>();
    for (const slot of ranked) {
      const options =
        slot.location === 'both'
          ? [slot]
          : slot.homeAlternatives
              .map((id) => byId.get(id))
              .filter((e): e is PickExercise => !!e);
      const fits = (c: PickExercise) =>
        c.location !== 'gym' &&
        // With chosen groups, an alternative of another group would break the choice.
        (!groups || inScope(c)) &&
        !hidden.has(c.id) &&
        !used.has(c.id) &&
        equipmentFits(c, available);
      // A flagged alternative is the last resort for the slot.
      const pick =
        options.find((c) => fits(c) && !input.injured?.has(c.id)) ?? options.find(fits);
      if (!pick) continue;
      used.add(pick.id);
      pool.push({
        exercise: pick,
        recency: slotRecency(slot),
        order: order.get(slot.id)!,
      });
    }

    // Home exercises that no gym exercise points to, such as custom ones.
    const pointedTo = new Set(catalog.flatMap((e) => e.homeAlternatives));
    for (const e of catalog) {
      if (!inScope(e) || e.location === 'gym' || slots.includes(e)) continue;
      if (pointedTo.has(e.id) || used.has(e.id) || hidden.has(e.id)) continue;
      if (!equipmentFits(e, available)) continue;
      used.add(e.id);
      pool.push({ exercise: e, recency: done(e.id), order: order.get(e.id)! });
    }
  }

  const split = withoutInjured(pool, input.injured);
  pool = split.kept;

  const ranked = [...pool].sort(
    (a, b) =>
      Number(!favorites.has(a.exercise.id)) - Number(!favorites.has(b.exercise.id)) ||
      a.recency.localeCompare(b.recency) ||
      a.order - b.order,
  );

  const compounds = ranked.filter((e) => e.exercise.kind === 'compound');
  const isolation = ranked.filter((e) => e.exercise.kind !== 'compound');
  const quota = Math.ceil(count / 2);
  const chosen: Entry[] = [];
  const compoundsSoFar = () =>
    chosen.filter((e) => e.exercise.kind === 'compound').length;
  if (input.groups) {
    // Cover each chosen group once. A compound is preferred until the quota is met.
    const groupOfEntry = (e: Entry) => groupOfMuscle(e.exercise.primaryMuscles[0]);
    for (const g of input.groups) {
      if (chosen.length >= count) break;
      const own = ranked.filter((e) => groupOfEntry(e) === g && !chosen.includes(e));
      const pick =
        (compoundsSoFar() < quota && own.find((e) => e.exercise.kind === 'compound')) ||
        own[0];
      if (pick) chosen.push(pick);
    }
    // Coverage can fill the list with isolation moves. Trade one for an unused compound of
    // the same group until the quota is met, so every group stays covered.
    for (const c of compounds) {
      if (compoundsSoFar() >= quota) break;
      if (chosen.includes(c)) continue;
      const at = chosen.findIndex(
        (e) => e.exercise.kind !== 'compound' && groupOfEntry(e) === groupOfEntry(c),
      );
      if (at >= 0) chosen[at] = c;
    }
  }
  for (const e of compounds)
    if (compoundsSoFar() < quota && chosen.length < count && !chosen.includes(e))
      chosen.push(e);
  for (const e of isolation)
    if (chosen.length < count && !chosen.includes(e)) chosen.push(e);
  for (const e of compounds)
    if (chosen.length < count && !chosen.includes(e)) chosen.push(e);

  // Too few unflagged lifts: flagged ones fill the rest, to be done scaled.
  for (const e of split.dropped) {
    if (chosen.length >= count) break;
    if (!chosen.includes(e)) chosen.push(e);
  }

  // Compounds first, each group in rank order.
  const rankOf = new Map([...ranked, ...split.dropped].map((e, i) => [e, i]));
  return chosen
    .sort(
      (a, b) =>
        Number(a.exercise.kind !== 'compound') - Number(b.exercise.kind !== 'compound') ||
        rankOf.get(a)! - rankOf.get(b)!,
    )
    .map((e) => e.exercise);
}

/** How many core moves a finisher adds. */
export const FINISHER_COUNT = 2;

/** The groups a finisher draws from. Lower back is left out: hinges do not belong at the end. */
export const FINISHER_GROUPS: readonly MuscleGroupKey[] = ['abs', 'obliques'];

/**
 * A short core finisher: up to `count` abs and oblique moves that are not already in the
 * session. Isolation moves come first, and barbell compounds are never used.
 */
export function pickFinisher(
  input: Omit<PickInput, 'focus' | 'groups' | 'count'>,
  exclude: ReadonlySet<string>,
  count = FINISHER_COUNT,
): PickExercise[] {
  // Excluded moves and barbell compounds leave the pool first, so a flagged move is swapped for a
  // sibling that can really be used.
  const all = pickExercises({
    ...input,
    catalog: input.catalog.filter(
      (e) => !(e.kind === 'compound' && e.equipment.includes('barbell')),
    ),
    hidden: new Set([...(input.hidden ?? []), ...exclude]),
    focus: 'core',
    groups: FINISHER_GROUPS,
    count: input.catalog.length,
  }).filter(
    (e) =>
      !exclude.has(e.id) && !(e.kind === 'compound' && e.equipment.includes('barbell')),
  );
  const isolation = all.filter((e) => e.kind !== 'compound');
  return [...isolation, ...all.filter((e) => e.kind === 'compound')].slice(0, count);
}
