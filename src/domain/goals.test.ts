import { describe, expect, it } from 'vitest';
import {
  FLEXIBILITY_GOALS,
  MAX_CUSTOM_GOALS,
  MAX_GOAL_LENGTH,
  STRENGTH_GOALS,
  addCustomGoal,
  cleanGoal,
  customGoals,
  removeGoal,
} from './goals';

describe('goals', () => {
  it('has more presets in two groups, with no repeats', () => {
    expect(FLEXIBILITY_GOALS.length).toBeGreaterThan(4);
    expect(STRENGTH_GOALS.length).toBeGreaterThan(2);
    const all = [...FLEXIBILITY_GOALS, ...STRENGTH_GOALS];
    expect(new Set(all).size).toBe(all.length);
  });

  it('cleans a goal: one line, trimmed, capped', () => {
    expect(cleanGoal('  Do   the\n splits  ')).toBe('Do the splits');
    expect(cleanGoal('x'.repeat(80))).toHaveLength(MAX_GOAL_LENGTH);
  });

  it('adds a goal you wrote and lists it as custom', () => {
    const r = addCustomGoal(['Splits'], ' Climb V5 ');
    expect(r).toEqual({ ok: true, tags: ['Splits', 'Climb V5'] });
    if (r.ok) expect(customGoals(r.tags)).toEqual(['Climb V5']);
  });

  it('rejects empty, duplicate (any case) and too many', () => {
    expect(addCustomGoal([], '   ')).toEqual({ ok: false, reason: 'empty' });
    expect(addCustomGoal(['Splits'], 'splits')).toEqual({
      ok: false,
      reason: 'duplicate',
    });
    const full = Array.from({ length: MAX_CUSTOM_GOALS }, (_, i) => `Mine ${i}`);
    expect(addCustomGoal(full, 'One more')).toEqual({ ok: false, reason: 'limit' });
    // Presets do not count toward the limit.
    expect(addCustomGoal([...full.slice(1), 'Splits'], 'One more').ok).toBe(true);
  });

  it('removes a goal', () => {
    expect(removeGoal(['Splits', 'Mine'], 'Mine')).toEqual(['Splits']);
  });

  it('treats an old saved tag that is no longer a preset as custom', () => {
    expect(customGoals(['General', 'Splits'])).toEqual(['General']);
  });
});
