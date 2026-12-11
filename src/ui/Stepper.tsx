import { useState } from 'react';
import { NumberSheet } from './NumberSheet';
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
  /**
   * Makes the value tappable. A sheet opens to type a number, which is faster than the buttons
   * for a big jump. The unit is only for the sheet's label.
   */
  entry?: { unit?: string };
}

/** Number control with plus and minus buttons. Tapping the value can open a typing sheet. */
export function Stepper({
  label,
  value,
  min,
  max,
  step = 1,
  format,
  onChange,
  entry,
}: Props) {
  const [typing, setTyping] = useState(false);
  const clamp = (n: number) => Math.min(max, Math.max(min, Number(n.toFixed(6))));
  const text = format ? format(value) : String(value);

  return (
    <div className={styles.stepper} role="group" aria-label={label}>
      <button
        type="button"
        className={styles.button}
        aria-label={`Decrease ${label}`}
        disabled={value <= min}
        onClick={() => onChange(clamp(value - step))}
      >
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path
            d="M4 10h12"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
      </button>
      {entry ? (
        <button
          type="button"
          className={`${styles.value} ${styles.entry} num`}
          aria-label={`${label}: ${text}. Tap to type a value`}
          onClick={() => setTyping(true)}
        >
          {text}
        </button>
      ) : (
        <output className={`${styles.value} num`} aria-live="polite">
          {text}
        </output>
      )}
      <button
        type="button"
        className={styles.button}
        aria-label={`Increase ${label}`}
        disabled={value >= max}
        onClick={() => onChange(clamp(value + step))}
      >
        <svg viewBox="0 0 20 20" aria-hidden="true">
          <path
            d="M4 10h12M10 4v12"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
      </button>
      {entry ? (
        <NumberSheet
          open={typing}
          title={`Set ${label}`}
          value={value}
          min={min}
          max={max}
          unit={entry.unit}
          onSave={(n) => {
            setTyping(false);
            onChange(clamp(n));
          }}
          onClose={() => setTyping(false)}
        />
      ) : null}
    </div>
  );
}
