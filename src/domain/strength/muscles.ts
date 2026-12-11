/** The four subgroups. The rotation uses push, legs and pull. Core is picked or added as a finisher. */
export const SUBGROUPS = ['push', 'pull', 'legs', 'core'] as const;
export type Subgroup = (typeof SUBGROUPS)[number];

export const SUBGROUP_LABELS: Record<Subgroup, string> = {
  push: 'Push',
  pull: 'Pull',
  legs: 'Legs',
  core: 'Core',
};

/**
 * The muscle groups a session can train. Each belongs to one subgroup. `muscles` lists the
 * detailed muscle keys used in the catalog. An exercise's group comes from its first muscle.
 */
export const MUSCLE_GROUPS = [
  { key: 'chest', label: 'Chest', subgroup: 'push', muscles: ['chest'] },
  {
    key: 'shoulders',
    label: 'Shoulders',
    subgroup: 'push',
    muscles: ['front_delts', 'side_delts'],
  },
  { key: 'triceps', label: 'Triceps', subgroup: 'push', muscles: ['triceps'] },
  { key: 'traps', label: 'Traps', subgroup: 'push', muscles: ['upper_traps'] },
  { key: 'back', label: 'Back', subgroup: 'pull', muscles: ['lats', 'upper_back'] },
  { key: 'rear_delts', label: 'Rear delts', subgroup: 'pull', muscles: ['rear_delts'] },
  { key: 'biceps', label: 'Biceps', subgroup: 'pull', muscles: ['biceps', 'brachialis'] },
  {
    key: 'forearms',
    label: 'Forearms',
    subgroup: 'pull',
    muscles: ['forearm_flexors', 'forearm_extensors'],
  },
  { key: 'quads', label: 'Quads', subgroup: 'legs', muscles: ['quads'] },
  { key: 'hamstrings', label: 'Hamstrings', subgroup: 'legs', muscles: ['hamstrings'] },
  { key: 'glutes', label: 'Glutes', subgroup: 'legs', muscles: ['glutes', 'glute_med'] },
  { key: 'adductors', label: 'Inner thighs', subgroup: 'legs', muscles: ['adductors'] },
  { key: 'calves', label: 'Calves', subgroup: 'legs', muscles: ['calves', 'tibialis'] },
  { key: 'abs', label: 'Abs', subgroup: 'core', muscles: ['abs'] },
  { key: 'obliques', label: 'Obliques', subgroup: 'core', muscles: ['obliques'] },
  {
    key: 'lower_back',
    label: 'Lower back',
    subgroup: 'core',
    muscles: ['back_extensors'],
  },
] as const satisfies readonly {
  key: string;
  label: string;
  subgroup: Subgroup;
  muscles: readonly string[];
}[];

export type MuscleGroupKey = (typeof MUSCLE_GROUPS)[number]['key'];

const groupByMuscle = new Map<string, MuscleGroupKey>(
  MUSCLE_GROUPS.flatMap((g) => g.muscles.map((m) => [m, g.key] as const)),
);

/** The group of a detailed muscle key, or undefined for an unknown key. */
export const groupOfMuscle = (muscle: string | undefined): MuscleGroupKey | undefined =>
  muscle === undefined ? undefined : groupByMuscle.get(muscle);

export const groupLabel = (key: MuscleGroupKey): string =>
  MUSCLE_GROUPS.find((g) => g.key === key)!.label;

export const subgroupOf = (key: MuscleGroupKey): Subgroup =>
  MUSCLE_GROUPS.find((g) => g.key === key)!.subgroup;

/** The groups of a subgroup, in display order. */
export const groupsIn = (subgroup: Subgroup): MuscleGroupKey[] =>
  MUSCLE_GROUPS.filter((g) => g.subgroup === subgroup).map((g) => g.key);

/** Every muscle group key, in display order. */
export const ALL_GROUPS: readonly MuscleGroupKey[] = MUSCLE_GROUPS.map((g) => g.key);
