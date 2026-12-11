import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import { App } from './App';
import './styles/tokens.css';
import './styles/global.css';
import { openDb } from './data/db';
import { mark } from './ui/startup';

mark('bundle-start');
// Start opening the database now. React renders at once and the screens wait on their reads.
void openDb();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
);
