import { Navigate, Route, Routes } from 'react-router-dom';
import { LiftScreen } from './LiftScreen';
import { SessionRoute } from './SessionRoute';
import { SummaryRoute } from './SummaryRoute';

export function LiftRoutes() {
  return (
    <Routes>
      <Route index element={<LiftScreen />} />
      <Route path="session/:id" element={<SessionRoute />} />
      <Route path="summary/:id" element={<SummaryRoute />} />
      <Route path="*" element={<Navigate to="/lift" replace />} />
    </Routes>
  );
}
