import styles from './Chips.module.css';

export interface ChipOption<T extends string | number> {
  value: T;
  label: string;
}

interface SingleProps<T extends string | number> {
  label: string;
  options: ChipOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

/** Pick one. */
export function ChoiceChips<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: SingleProps<T>) {
  return (
    <div className={styles.chips} role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          className={o.value === value ? `${styles.chip} ${styles.on}` : styles.chip}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

interface MultiProps<T extends string | number> {
  label: string;
  options: ChipOption<T>[];
  values: T[];
  onChange: (values: T[]) => void;
  /**
   * Called with the one value that was tapped, instead of `onChange`. Use it when the caller
   * applies the toggle to the newest stored list, so quick taps cannot overwrite each other.
   */
  onToggle?: (value: T) => void;
}

/** Pick any number. */
export function MultiChips<T extends string | number>({
  label,
  options,
  values,
  onChange,
  onToggle,
}: MultiProps<T>) {
  const toggle = (v: T) =>
    onToggle
      ? onToggle(v)
      : onChange(values.includes(v) ? values.filter((x) => x !== v) : [...values, v]);
  return (
    <div className={styles.chips} role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={values.includes(o.value)}
          className={
            values.includes(o.value) ? `${styles.chip} ${styles.on}` : styles.chip
          }
          onClick={() => toggle(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
