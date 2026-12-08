import { Navigate, Route, Routes } from 'react-router-dom';
import { TabBar } from './ui/TabBar';
import { UpdatePrompt } from './ui/UpdatePrompt';
import { TodayScreen } from './features/today/TodayScreen';
import { StretchScreen } from './features/stretch/StretchScreen';
import { LiftScreen } from './features/lift/LiftScreen';
import { ProgressScreen } from './features/progress/ProgressScreen';
import { SettingsScreen } from './features/settings/SettingsScreen';
import styles from './App.module.css';

export function App() {
  return (
    <div className={styles.shell}>
      <main className={styles.main}>
        <Routes>
          <Route path="/today" element={<TodayScreen />} />
          <Route path="/stretch" element={<StretchScreen />} />
          <Route path="/lift" element={<LiftScreen />} />
          <Route path="/progress" element={<ProgressScreen />} />
          <Route path="/settings" element={<SettingsScreen />} />
          <Route path="*" element={<Navigate to="/today" replace />} />
        </Routes>
      </main>
      <UpdatePrompt />
      <TabBar />
    </div>
  );
}
