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

/** One line, single spaces, at most MAX_GOAL_LENGTH characters. */
export const cleanGoal = (text: string): string =>
  text.replace(/\s+/g, ' ').trim().slice(0, MAX_GOAL_LENGTH).trim();

export type AddGoalResult =
  { ok: true; tags: string[] } | { ok: false; reason: 'empty' | 'duplicate' | 'limit' };

/** Adds a goal you wrote. Duplicates are matched without regard to case. */
export function addCustomGoal(tags: readonly string[], text: string): AddGoalResult {
  const goal = cleanGoal(text);
  if (!goal) return { ok: false, reason: 'empty' };
  if (tags.some((t) => t.toLowerCase() === goal.toLowerCase())) {
    return { ok: false, reason: 'duplicate' };
  }
  if (customGoals(tags).length >= MAX_CUSTOM_GOALS) return { ok: false, reason: 'limit' };
  return { ok: true, tags: [...tags, goal] };
}

export const removeGoal = (tags: readonly string[], goal: string): string[] =>
  tags.filter((t) => t !== goal);

export const GOAL_PROBLEM: Record<'empty' | 'duplicate' | 'limit', string> = {
  empty: 'Type a goal first.',
  duplicate: 'That goal is already in your list.',
  limit: `You can add up to ${MAX_CUSTOM_GOALS} goals of your own. Remove one first.`,
};
