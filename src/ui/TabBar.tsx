import { NavLink } from 'react-router-dom';
import styles from './TabBar.module.css';

const TABS = [
  { to: '/today', label: 'Today' },
  { to: '/stretch', label: 'Stretch' },
  { to: '/lift', label: 'Lift' },
  { to: '/progress', label: 'Progress' },
  { to: '/settings', label: 'Settings' },
] as const;

export function TabBar() {
  return (
    <nav className={styles.bar} aria-label="Main">
      {TABS.map((tab) => (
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
