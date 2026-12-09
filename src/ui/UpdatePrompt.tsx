import { useUpdate } from './updateContext';
import styles from './UpdatePrompt.module.css';

/** The floating "Update ready" banner. The Today tab shows its own banner instead. */
export function UpdatePrompt() {
  const { ready, reload } = useUpdate();
  if (!ready) return null;

  return (
    <div className={styles.banner} role="status">
      <span>Update ready</span>
      <button type="button" onClick={reload}>
        Reload
      </button>
    </div>
  );
}
