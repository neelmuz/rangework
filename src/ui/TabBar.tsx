import { NavLink } from 'react-router-dom';
import { ALL_ON, type Tracks } from '../domain/tracks';
import styles from './TabBar.module.css';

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
          className={({ isActive }) =>
            isActive ? `${styles.tab} ${styles.active}` : styles.tab
          }
        >
          {tab.label}
        </NavLink>
      ))}
    </nav>
  );
}
