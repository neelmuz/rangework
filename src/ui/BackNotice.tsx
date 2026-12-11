import styles from './UpdatePrompt.module.css';

/** Shown for two seconds after the first back press on the first screen. */
export function BackNotice() {
  return (
    <div className={styles.banner} role="status">
      <span>Press back again to exit.</span>
    </div>
  );
}
