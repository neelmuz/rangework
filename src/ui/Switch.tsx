import styles from './Switch.module.css';

interface Props {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

/** On and off row. The whole row is the touch target. */
export function Switch({ label, checked, onChange }: Props) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      className={styles.row}
      onClick={() => onChange(!checked)}
    >
      <span>{label}</span>
      <span
        className={checked ? `${styles.track} ${styles.on}` : styles.track}
        aria-hidden="true"
      >
        <span className={styles.thumb} />
      </span>
    </button>
  );
}
