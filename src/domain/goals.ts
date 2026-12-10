// Goal tags: preset groups plus goals the user writes. Pure logic, no storage.

export const FLEXIBILITY_GOALS = [
  'Splits',
  'Kicking',
  'Desk posture',
  'Hips',
  'Hamstrings',
  'Shoulders and upper back',
  'Lower back',
  'Recovery',
] as const;

export const STRENGTH_GOALS = [
  'Build strength',
  'Build muscle',
  'Stay consistent',
  'General fitness',
] as const;

export const PRESET_GOALS: readonly string[] = [...FLEXIBILITY_GOALS, ...STRENGTH_GOALS];

export const MAX_CUSTOM_GOALS = 5;
export const MAX_GOAL_LENGTH = 30;

/** Tags that are not presets. Older saved goals that are no longer presets show here too. */
export const customGoals = (tags: readonly string[]): string[] =>
  tags.filter((t) => !PRESET_GOALS.includes(t));

/** One line with single spaces. Length is checked by addCustomGoal, not cut here. */
export const cleanGoal = (text: string): string => text.replace(/\s+/g, ' ').trim();

export type GoalProblem = 'empty' | 'long' | 'duplicate' | 'limit';

export type AddGoalResult =
  { ok: true; tags: string[] } | { ok: false; reason: GoalProblem };

/** Adds a goal you wrote. Duplicates are matched without regard to case. */
export function addCustomGoal(tags: readonly string[], text: string): AddGoalResult {
  const goal = cleanGoal(text);
  if (!goal) return { ok: false, reason: 'empty' };
  if (goal.length > MAX_GOAL_LENGTH) return { ok: false, reason: 'long' };
  if (tags.some((t) => t.toLowerCase() === goal.toLowerCase())) {
    return { ok: false, reason: 'duplicate' };
  }
  if (customGoals(tags).length >= MAX_CUSTOM_GOALS) return { ok: false, reason: 'limit' };
  return { ok: true, tags: [...tags, goal] };
}

export const removeGoal = (tags: readonly string[], goal: string): string[] =>
  tags.filter((t) => t !== goal);

export const toggleGoal = (tags: readonly string[], goal: string): string[] =>
  tags.includes(goal) ? removeGoal(tags, goal) : [...tags, goal];

/**
 * The goals to show for the tracks that are on. A preset of a track that is off is kept in
 * storage but hidden. Goals the user wrote always show.
 */
export function goalsForTracks(
  tags: readonly string[],
  tracks: { lift: boolean; stretch: boolean },
): string[] {
  return tags.filter((t) =>
    (FLEXIBILITY_GOALS as readonly string[]).includes(t)
      ? tracks.stretch
      : (STRENGTH_GOALS as readonly string[]).includes(t)
        ? tracks.lift
        : true,
  );
}

export const GOAL_PROBLEM: Record<GoalProblem, string> = {
  empty: 'Type a goal first.',
  long: `Use ${MAX_GOAL_LENGTH} characters or fewer.`,
  duplicate: 'That goal is already in your list.',
  limit: `You can add up to ${MAX_CUSTOM_GOALS} goals of your own. Remove one first.`,
};
