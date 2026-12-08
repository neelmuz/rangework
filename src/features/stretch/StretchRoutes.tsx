import { Navigate, Route, Routes } from 'react-router-dom';
import { CustomStretchForm } from './CustomStretchForm';
import { EditorRoute } from './EditorScreen';
import { LibraryScreen } from './LibraryScreen';
import { SessionRoute } from './SessionRoute';
import { StretchScreen } from './StretchScreen';

export function StretchRoutes() {
  return (
    <Routes>
      <Route index element={<StretchScreen />} />
      <Route path="session/:region" element={<SessionRoute />} />
      <Route path="library" element={<LibraryScreen />} />
      <Route path="library/new" element={<CustomStretchForm />} />
      <Route path="edit/:region" element={<EditorRoute />} />
      <Route path="*" element={<Navigate to="/stretch" replace />} />
    </Routes>
  );
}
