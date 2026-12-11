import { useEffect, useState } from 'react';

// Back twice to exit. The history gets one sentinel entry under the app:
//   [base] [app ...]
// Tabs replace their entry instead of pushing, so back from a tab lands on the base entry. The
// first time that happens the app shows a notice and moves forward again. A second back within
// the window goes on past the base entry, which leaves the app. Screens opened from a tab
// still push, so back inside the app works as before.

export const EXIT_WINDOW_MS = 2000;
const FLAG = 'rangework-back-guard';

interface Options {
  /** Off in a normal browser tab, where leaving by back is expected. */
  enabled: boolean;
  windowMs?: number;
}

/** True while the "press back again" notice is up. */
export function useBackToExit({ enabled, windowMs = EXIT_WINDOW_MS }: Options): boolean {
  const [notice, setNotice] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    // Set up once for this tab's history. A reload keeps the entries.
    if (sessionStorage.getItem(FLAG) !== '1') {
      sessionStorage.setItem(FLAG, '1');
      window.history.replaceState({ ...(window.history.state ?? {}), base: true }, '');
      window.history.pushState({ app: true }, '', window.location.href);
    }

    let armed = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const onPop = (e: PopStateEvent) => {
      const state = e.state as { base?: boolean } | null;
      if (!state?.base) return;
      if (armed) {
        // Second back inside the window: leave.
        clearTimeout(timer);
        armed = false;
        window.history.back();
        return;
      }
      armed = true;
      setNotice(true);
      timer = setTimeout(() => {
        armed = false;
        setNotice(false);
      }, windowMs);
      window.history.forward();
    };

    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      clearTimeout(timer);
    };
  }, [enabled, windowMs]);

  return notice;
}

/** True when the app runs as an installed app, not in a browser tab. */
export function isInstalled(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return window.matchMedia?.('(display-mode: standalone)').matches === true || nav.standalone === true;
}
