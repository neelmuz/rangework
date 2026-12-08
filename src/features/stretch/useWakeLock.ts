import { useEffect } from 'react';

interface Sentinel {
  release: () => Promise<void>;
}

/**
 * Keeps the screen on while `active` is true, where the browser allows it. The browser
 * drops the lock when the tab is hidden, so it is asked for again on return.
 */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    const api = (
      navigator as Navigator & {
        wakeLock?: { request: (type: 'screen') => Promise<Sentinel> };
      }
    ).wakeLock;
    if (!active || !api) return;

    let sentinel: Sentinel | null = null;
    let cancelled = false;

    async function acquire() {
      if (document.visibilityState !== 'visible' || sentinel || !api) return;
      try {
        const got = await api.request('screen');
        if (cancelled) await got.release();
        else sentinel = got;
      } catch {
        // The browser refused. The timer still works without it.
      }
    }

    const onVisible = () => {
      sentinel = null;
      void acquire();
    };
    void acquire();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
      void sentinel?.release().catch(() => {});
      sentinel = null;
    };
  }, [active]);
}
