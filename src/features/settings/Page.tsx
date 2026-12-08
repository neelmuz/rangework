import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import styles from '../../ui/layout.module.css';

export function SettingsPage({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className={styles.page}>
      <div>
        <Link to="/settings" className={styles.back}>
          Back to settings
        </Link>
        <h1>{title}</h1>
      </div>
      {children}
    </div>
  );
}
