// Injury flags (SPEC_V3 13m). A flag is one exercise or one stretch the user cannot do. The rule
// is swap first, else scale: a flagged item is left out when an alternative of the same muscle
// exists, and kept with softer guidance when none does. Nothing is ever blocked.

export interface InjuryRef {
  kind: 'lift' | 'stretch';
  itemId: string;
}

export interface InjuryFlags {
  lift: ReadonlySet<string>;
  stretch: ReadonlySet<string>;
}

export const NO_INJURIES: InjuryFlags = { lift: new Set(), stretch: new Set() };

export function flagsOf(injuries: ReadonlyArray<InjuryRef>): InjuryFlags {
  return {
    lift: new Set(injuries.filter((i) => i.kind === 'lift').map((i) => i.itemId)),
    stretch: new Set(injuries.filter((i) => i.kind === 'stretch').map((i) => i.itemId)),
  };
}

/** A flagged lift that stays in a session is done at this share of the usual load. */
export const INJURY_LOAD_FACTOR = 0.5;

export const LIFT_SCALED_NOTE =
  'Flagged. Use about half the usual load, stay in a pain-free range, and pick a supported variant if you can.';

/** The load for a flagged lift that stays in the session, rounded down to a whole step. */
export function scaledLoad(load: number, step: number): number {
  if (!Number.isFinite(load) || load <= 0) return 0;
  const half = load * INJURY_LOAD_FACTOR;
  if (!(step > 0)) return half;
  // At least one step, so a small load does not become zero. Rounded to hide float noise.
  const steps = Math.max(1, Math.floor(half / step + 1e-9));
  return Math.round(steps * step * 1e6) / 1e6;
}

export const STRETCH_SCALED_NOTE = 'Flagged. Use the easier version and stop at the first pain.';

/** The ids in `ids` that are flagged, in order. These stay in a plan only because nothing else fits. */
export function keptFlagged(ids: ReadonlyArray<string>, flagged: ReadonlySet<string>): string[] {
  return ids.filter((id) => flagged.has(id));
}

export interface ReviewableInjury {
  id: string;
  reviewOn?: string;
}

/** Flags whose review date is today or earlier, oldest first. Flags with no date never come up. */
export function reviewDue<T extends ReviewableInjury>(injuries: ReadonlyArray<T>, today: string): T[] {
  return injuries
    .filter((i) => i.reviewOn !== undefined && i.reviewOn <= today)
    .sort((a, b) => a.reviewOn!.localeCompare(b.reviewOn!) || a.id.localeCompare(b.id));
}

/** A stretch that can stand in for another one. */
export interface StretchAlternative {
  id: string;
  muscles: readonly string[];
  kind: 'Hold' | 'Dynamic';
  level: number;
}

/**
 * The nearest alternative to a flagged stretch, for the injury screen to suggest. The routines
 * swap by region pool or by lifted group instead. It picks a stretch that is not flagged and
 * not already `taken`, sharing the most muscle groups, then the same kind, then the closest level, then the id. Undefined when
 * no other stretch shares a muscle group.
 */
export function nearestStretch(
  flagged: StretchAlternative,
  candidates: ReadonlyArray<StretchAlternative>,
  flags: InjuryFlags,
  taken: ReadonlySet<string> = new Set(),
): StretchAlternative | undefined {
  const score = (c: StretchAlternative) => ({
    shared: c.muscles.filter((m) => flagged.muscles.includes(m)).length,
    sameKind: c.kind === flagged.kind ? 1 : 0,
    gap: Math.abs(c.level - flagged.level),
  });
  const ranked = candidates
    .filter((c) => c.id !== flagged.id && !flags.stretch.has(c.id) && !taken.has(c.id))
    .map((c) => ({ c, s: score(c) }))
    .filter((x) => x.s.shared > 0)
    .sort(
      (a, b) =>
        b.s.shared - a.s.shared ||
        b.s.sameKind - a.s.sameKind ||
        a.s.gap - b.s.gap ||
        a.c.id.localeCompare(b.c.id),
    );
  return ranked[0]?.c;
}
