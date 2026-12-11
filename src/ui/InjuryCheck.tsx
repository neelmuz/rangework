import { setInjured } from '../data/injury';
import { useInjuries } from './hooks';
import styles from './InjuryCheck.module.css';

/** The checkbox alone. A list reads the flags once and passes `on` to every row. */
export function InjuryCheckView({
  kind,
  itemId,
  name,
  on,
  disabled = false,
}: {
  kind: 'lift' | 'stretch';
  itemId: string;
  name: string;
  on: boolean;
  disabled?: boolean;
}) {
  return (
    <label className={styles.check}>
      <input
        type="checkbox"
        checked={on}
        disabled={disabled}
        aria-label={`Injury: can’t do this (${name})`}
        onChange={(e) => void setInjured(kind, itemId, e.target.checked)}
      />
      <span>Injury: can’t do this</span>
    </label>
  );
}

/**
 * "Injury: can't do this" for one exercise or stretch. A flagged item is swapped out of
 * plans, or kept with softer guidance when nothing else fits. The flag lasts until cleared.
 */
export function InjuryCheck(props: { kind: 'lift' | 'stretch'; itemId: string; name: string }) {
  const injuries = useInjuries();
  return (
    <InjuryCheckView
      {...props}
      on={injuries?.some((i) => i.id === `${props.kind}:${props.itemId}`) ?? false}
      disabled={injuries === undefined}
    />
  );
}
