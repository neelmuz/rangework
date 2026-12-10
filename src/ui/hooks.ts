import { useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { Accent, TextSize } from '../config/app';
import { getMeta, getProfile, getSettings } from '../data/repos';

// Live reads. Each returns undefined for the first render, then the saved row (or a default).

export const useSettings = () => useLiveQuery(() => getSettings(), []);
export const useProfile = () => useLiveQuery(() => getProfile(), []);
export const useMeta = () => useLiveQuery(() => getMeta(), []);
/** Which tracks are on. Undefined until the profile has loaded. */
export const useTracks = () => useLiveQuery(async () => (await getProfile()).tracks, []);

/** Applies theme, accent and text size to the root element. "system" lets the media query decide. */
export function useTheme(
  theme: 'system' | 'light' | 'dark' | undefined,
  accent: Accent = 'green',
  textSize: TextSize = 'default',
): void {
  useEffect(() => {
    const root = document.documentElement;
    if (!theme || theme === 'system') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', theme);
    // Green is the default and needs no attribute.
    if (accent === 'green') root.removeAttribute('data-accent');
    else root.setAttribute('data-accent', accent);
    if (textSize === 'default') root.removeAttribute('data-text');
    else root.setAttribute('data-text', textSize);
  }, [theme, accent, textSize]);
}
