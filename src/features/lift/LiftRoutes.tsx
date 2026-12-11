import { Navigate, Route, Routes } from 'react-router-dom';
import { LiftLibraryScreen } from './LiftLibraryScreen';
import { LiftScreen } from './LiftScreen';
import { SessionRoute } from './SessionRoute';
import { SummaryRoute } from './SummaryRoute';

export function LiftRoutes() {
  return (
    <Routes>
      <Route index element={<LiftScreen />} />
      <Route path="library" element={<LiftLibraryScreen />} />
      <Route path="session/:id" element={<SessionRoute />} />
      <Route path="summary/:id" element={<SummaryRoute />} />
      <Route path="*" element={<Navigate to="/lift" replace />} />
    </Routes>
  );
}
