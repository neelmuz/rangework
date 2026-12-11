import { useEffect, useRef } from 'react';
import { compactOldSets } from './data/compact';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { mark, markOnce, saveStartup } from './lib/diag';
import { BackNotice } from './ui/BackNotice';
import { isInstalled, useBackToExit } from './ui/useBackToExit';
import { TabBar } from './ui/TabBar';
import { UpdatePrompt } from './ui/UpdatePrompt';
import { UpdateProvider } from './ui/update';
import { useMeta, useSettings, useTheme, useTracks } from './ui/hooks';
import { ALL_ON } from './domain/tracks';
import { TodayScreen } from './features/today/TodayScreen';
import { StretchRoutes } from './features/stretch/StretchRoutes';
import { LiftRoutes } from './features/lift/LiftRoutes';
import { ProgressScreen } from './features/progress/ProgressScreen';
import { SettingsRoutes } from './features/settings/SettingsRoutes';
import { OnboardingFlow } from './features/onboarding/OnboardingFlow';
import styles from './App.module.css';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { Loading } from './ui/Loading';

/** Session screens have their own bottom dock, so the tab bar hides there. */
const isSessionPath = (path: string) =>
  path.startsWith('/stretch/session') ||
  path.startsWith('/lift/session') ||
  path.startsWith('/lift/summary');

export function AppShell() {
  const { pathname } = useLocation();
  const inSession = isSessionPath(pathname);
  // Until the profile loads, the tab bar shows both tracks, and a deep link to a track screen
  // waits instead of drawing a screen that may be switched off.
  const loadedTracks = useTracks();
  const tracks = loadedTracks ?? ALL_ON;
  const backNotice = useBackToExit({ enabled: isInstalled() });
  return (
    <div className={styles.shell}>
      <main className={inSession ? `${styles.main} ${styles.session}` : styles.main}>
        <ErrorBoundary key={pathname}>
          <Routes>
            <Route path="/today" element={<TodayScreen />} />
            <Route
              path="/stretch/*"
              element={
                !loadedTracks ? (
                  <Loading />
                ) : tracks.stretch ? (
                  <StretchRoutes />
                ) : (
                  <Navigate to="/today" replace />
                )
              }
            />
            <Route
              path="/lift/*"
              element={
                !loadedTracks ? (
                  <Loading />
                ) : tracks.lift ? (
                  <LiftRoutes />
                ) : (
                  <Navigate to="/today" replace />
                )
              }
            />
            <Route path="/progress/*" element={<ProgressScreen />} />
            <Route path="/settings/*" element={<SettingsRoutes />} />
            <Route path="*" element={<Navigate to="/today" replace />} />
          </Routes>
        </ErrorBoundary>
      </main>
      {backNotice ? <BackNotice /> : null}
      {inSession || pathname === '/today' ? null : <UpdatePrompt />}
      {inSession ? null : <TabBar tracks={tracks} />}
    </div>
  );
}

/** Shows onboarding until it has been completed once, then the tabbed app. */
export function App() {
  const meta = useMeta();
  const settings = useSettings();
  const startupSaved = useRef(false);
  useTheme(settings?.theme, settings?.accent, settings?.textSize);
  // Record when the first read came back and the first paint after it. Settings shows this.
  useEffect(() => {
    if (!meta) return;
    markOnce('meta-loaded');
    const id = requestAnimationFrame(() => {
      markOnce('first-paint');
      if (!startupSaved.current) {
        startupSaved.current = true;
        saveStartup();
      }
    });
    return () => cancelAnimationFrame(id);
  }, [meta]);

  // Once the app is set up and the screen is idle, roll sets older than a year into summaries.
  const ready = Boolean(meta?.onboardedAt);
  useEffect(() => {
    if (!ready) return;
    const run = () =>
      void compactOldSets().catch((e: unknown) =>
        mark(`compact-failed: ${e instanceof Error ? e.message : 'unknown'}`),
      );
    if (typeof requestIdleCallback === 'function') {
      const id = requestIdleCallback(run, { timeout: 10_000 });
      return () => cancelIdleCallback(id);
    }
    const id = setTimeout(run, 3000);
    return () => clearTimeout(id);
  }, [ready]);

  // The provider registers the service worker. It wraps every state so the first visit is
  // cached even if onboarding is not finished.
  return (
    <UpdateProvider>
      {!meta ? (
        <Loading />
      ) : !meta.onboardedAt ? (
        <OnboardingFlow importedBands={meta.importedBands} />
      ) : (
        <AppShell />
      )}
    </UpdateProvider>
  );
}
