import styles from './Stepper.module.css';

interface Props {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  /** Text shown for the value, for example "15 min". */
  format?: (value: number) => string;
  onChange: (value: number) => void;
}

/** Number control with plus and minus buttons. No keyboard entry. */
export function Stepper({ label, value, min, max, step = 1, format, onChange }: Props) {
  const clamp = (n: number) => Math.min(max, Math.max(min, Number(n.toFixed(6))));
  return (
    <div className={styles.stepper} role="group" aria-label={label}>
      <button
        type="button"
        className={styles.button}
        aria-label={`Decrease ${label}`}
        disabled={value <= min}
        onClick={() => onChange(clamp(value - step))}
      >
        -
      </button>
      <output className={`${styles.value} num`} aria-live="polite">
        {format ? format(value) : value}
      </output>
      <button
        type="button"
        className={styles.button}
        aria-label={`Increase ${label}`}
        disabled={value >= max}
        onClick={() => onChange(clamp(value + step))}
      >
        +
      </button>
    </div>
  );
}
