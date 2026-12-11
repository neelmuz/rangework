import { NavLink } from 'react-router-dom';
import { ALL_ON, type Tracks } from '../domain/tracks';
import styles from './TabBar.module.css';

const ICONS: Record<string, string> = {
  '/today': 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z',
  '/stretch': 'M12 4.5a1.5 1.5 0 1 0 0 .01M5 20l5-8 2 3 7-5M10 12l-4-3',
  '/lift': 'M3 9v6M6 7v10M18 7v10M21 9v6M6 12h12',
  '/progress': 'M4 19V5M4 19h16M8 15l4-4 3 3 5-6',
  '/settings': 'M5 7h14M5 12h14M5 17h14M9 5v4M15 10v4M8 15v4',
};

const TABS = [
  { to: '/today', label: 'Today' },
  { to: '/stretch', label: 'Stretch', track: 'stretch' },
  { to: '/lift', label: 'Lift', track: 'lift' },
  { to: '/progress', label: 'Progress' },
  { to: '/settings', label: 'Settings' },
] as const;

/** A tab for a track that is off is hidden. */
export function TabBar({ tracks = ALL_ON }: { tracks?: Tracks }) {
  const shown = TABS.filter((t) => !('track' in t) || tracks[t.track]);
  return (
    <nav className={styles.bar} aria-label="Main">
      {shown.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          replace
          className={({ isActive }) =>
            isActive ? `${styles.tab} ${styles.active}` : styles.tab
          }
        >
          <span className={styles.icon}>
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d={ICONS[tab.to]} />
            </svg>
          </span>
          {tab.label}
        </NavLink>
      ))}
    </nav>
  );
}
