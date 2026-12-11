import { setInjured } from '../data/injury';
import { useInjuries } from './hooks';
import styles from './InjuryCheck.module.css';

/**
 * "Injury: can't do this" for one exercise or stretch. A flagged item is swapped out of
 * plans, or kept with softer guidance when nothing else fits. The flag lasts until cleared.
 */
export function InjuryCheck({
  kind,
  itemId,
  name,
}: {
  kind: 'lift' | 'stretch';
  itemId: string;
  name: string;
}) {
  const injuries = useInjuries();
  const on = injuries?.some((i) => i.id === `${kind}:${itemId}`) ?? false;
  return (
    <label className={styles.check}>
      <input
        type="checkbox"
        checked={on}
        disabled={injuries === undefined}
        aria-label={`Injury: can't do this (${name})`}
        onChange={(e) => void setInjured(kind, itemId, e.target.checked)}
      />
      <span>Injury: can’t do this</span>
    </label>
  );
}
