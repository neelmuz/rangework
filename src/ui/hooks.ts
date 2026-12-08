import { useEffect } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { getMeta, getProfile, getSettings } from '../data/repos';

// Live reads. Each returns undefined for the first render, then the saved row (or a default).

export const useSettings = () => useLiveQuery(() => getSettings(), []);
export const useProfile = () => useLiveQuery(() => getProfile(), []);
export const useMeta = () => useLiveQuery(() => getMeta(), []);

/** Applies the theme choice. "system" removes the attribute so the media query decides. */
export function useTheme(theme: 'system' | 'light' | 'dark' | undefined): void {
  useEffect(() => {
    const root = document.documentElement;
    if (!theme || theme === 'system') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', theme);
  }, [theme]);
}
