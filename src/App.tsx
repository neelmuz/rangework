import { Navigate, Route, Routes } from 'react-router-dom';
import { TabBar } from './ui/TabBar';
import { UpdatePrompt } from './ui/UpdatePrompt';
import { useMeta, useSettings, useTheme } from './ui/hooks';
import { TodayScreen } from './features/today/TodayScreen';
import { StretchScreen } from './features/stretch/StretchScreen';
import { LiftScreen } from './features/lift/LiftScreen';
import { ProgressScreen } from './features/progress/ProgressScreen';
import { SettingsRoutes } from './features/settings/SettingsRoutes';
import { OnboardingFlow } from './features/onboarding/OnboardingFlow';
import styles from './App.module.css';

export function AppShell() {
  return (
    <div className={styles.shell}>
      <main className={styles.main}>
        <Routes>
          <Route path="/today" element={<TodayScreen />} />
          <Route path="/stretch" element={<StretchScreen />} />
          <Route path="/lift" element={<LiftScreen />} />
          <Route path="/progress" element={<ProgressScreen />} />
          <Route path="/settings/*" element={<SettingsRoutes />} />
          <Route path="*" element={<Navigate to="/today" replace />} />
        </Routes>
      </main>
      <UpdatePrompt />
      <TabBar />
    </div>
  );
}

/** Shows onboarding until it has been completed once, then the tabbed app. */
export function App() {
  const meta = useMeta();
  const settings = useSettings();
  useTheme(settings?.theme);

  if (!meta) return null;
  if (!meta.onboardedAt) return <OnboardingFlow importedBands={meta.importedBands} />;
  return <AppShell />;
}
