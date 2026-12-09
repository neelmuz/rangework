import type { ReactNode } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { UpdateContext } from './updateContext';

/** Registers the service worker once and shares whether a new build is waiting. */
export function UpdateProvider({ children }: { children: ReactNode }) {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(url, registration) {
      if (!import.meta.env.DEV) return;
      console.log('[pwa] service worker registered', url, registration?.scope);
    },
    onRegisterError(error) {
      console.error('[pwa] service worker registration failed', error);
    },
  });
  return (
    <UpdateContext.Provider
      value={{ ready: needRefresh, reload: () => void updateServiceWorker(true) }}
    >
      {children}
    </UpdateContext.Provider>
  );
}
