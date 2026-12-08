// How a stretch uses the two sides of the body. The editor and the custom form offer the
// same three choices as the legacy app.

export interface SideChoice {
  key: 'both' | 'lr' | 'alt';
  label: string;
  sides: string[];
}

export const SIDE_CHOICES: SideChoice[] = [
  { key: 'both', label: 'Both sides together', sides: ['Both'] },
  { key: 'lr', label: 'Left, then right', sides: ['Left', 'Right'] },
  { key: 'alt', label: 'Alternate', sides: ['Alternate'] },
];

const same = (a: string[], b: string[]) =>
  a.length === b.length && a.every((v, i) => v === b[i]);

/** The choice key for a sides list, or "other" for lists such as ["30s each leg"]. */
export function sideKey(sides: string[]): SideChoice['key'] | 'other' {
  return SIDE_CHOICES.find((c) => same(c.sides, sides))?.key ?? 'other';
}

export function sidesFor(key: SideChoice['key']): string[] {
  return [...(SIDE_CHOICES.find((c) => c.key === key)?.sides ?? ['Both'])];
}
