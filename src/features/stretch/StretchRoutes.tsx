import { Navigate, Route, Routes } from 'react-router-dom';
import { SessionRoute } from './SessionRoute';
import { StretchScreen } from './StretchScreen';

export function StretchRoutes() {
  return (
    <Routes>
      <Route index element={<StretchScreen />} />
      <Route path="session/:region" element={<SessionRoute />} />
      <Route path="*" element={<Navigate to="/stretch" replace />} />
    </Routes>
  );
}
