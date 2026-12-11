import { useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { Accent, TextSize } from '../config/app';
import { db } from '../data/db';
import { getMeta, getProfile, getSettings } from '../data/repos';

// Live reads. Each returns undefined for the first render, then the saved row (or a default).

export const useSettings = () => useLiveQuery(() => getSettings(), []);
export const useProfile = () => useLiveQuery(() => getProfile(), []);
export const useMeta = () => useLiveQuery(() => getMeta(), []);
/** Every injury flag. Undefined until it has loaded. */
export const useInjuries = () => useLiveQuery(() => db.injuries.toArray(), []);
/** Which tracks are on. Undefined until the profile has loaded. */
export const useTracks = () => useLiveQuery(async () => (await getProfile()).tracks, []);

/** Applies theme, accent and text size to the root element. "system" lets the media query decide. */
export function useTheme(
  theme: 'system' | 'light' | 'dark' | undefined,
  accent: Accent = 'sage',
  textSize: TextSize = 'default',
): void {
  useEffect(() => {
    const root = document.documentElement;
    if (!theme || theme === 'system') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', theme);
    // Sage is the default and needs no attribute.
    if (accent === 'sage') root.removeAttribute('data-accent');
    else root.setAttribute('data-accent', accent);
    if (textSize === 'default') root.removeAttribute('data-text');
    else root.setAttribute('data-text', textSize);
    // Browser chrome follows the page color.
    const paper = getComputedStyle(root).getPropertyValue('--paper').trim();
    if (paper) {
      document
        .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
        .forEach((m) => m.setAttribute('content', paper));
    }
  }, [theme, accent, textSize]);
}
