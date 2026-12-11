import type { LiftSet } from '../../data/schemas';
import { formatWeight } from '../../domain/units';
import { Stepper } from '../../ui/Stepper';
import styles from './SessionRoute.module.css';

interface Props {
  set: LiftSet;
  /** "Warm-up 1", "Set 2", "To failure". */
  label: string;
  /** Show a load stepper. Bands and bodyweight work have none. */
  showLoad: boolean;
  /** The exercise has one weight box for all its sets, so a set with no load points there. */
  sharedLoad?: boolean;
  /** The set needs a load before it can be marked done. */
  requiresLoad: boolean;
  /** The jump of the load stepper. */
  increment: number;
  /** A hold counts seconds, not reps. */
  hold: boolean;
  onToggleDone: () => void;
  onAdjust: (delta: { reps?: number; load?: number }) => void;
  onRemove: () => void;
}

/** One set: load, reps and a done check. Warm-up sets look the same, marked by their label. */
export function SetRow({
  set,
  label,
  showLoad,
  sharedLoad,
  requiresLoad,
  increment,
  hold,
  onToggleDone,
  onAdjust,
  onRemove,
}: Props) {
  // A load set must have a load, and the failure set must have the reps that were done.
  const needsLoad = requiresLoad && set.load === 0;
  const needsReps = set.kind === 'failure' && set.reps === 0;
  const blocked = !set.done && (needsLoad || needsReps);
  const why = needsLoad
    ? sharedLoad
      ? 'Set the weight for all sets first.'
      : 'Pick a load first.'
    : needsReps
      ? 'Enter the reps you did.'
      : '';

  return (
    <li className={`${styles.set} ${set.done ? styles.isDone : ''}`}>
      <div className={styles.setHead}>
        <span className={styles.setLabel}>{label}</span>
        {/* A done set is kept. Mark it not done first to remove it. */}
        {set.done ? null : (
          <button
            type="button"
            className={styles.remove}
            aria-label={`Remove ${label}`}
            onClick={onRemove}
          >
            Remove
          </button>
        )}
      </div>
      <div className={styles.setControls}>
        {showLoad ? (
          <Stepper
            label={`${label} load`}
            value={set.load}
            min={0}
            max={2000}
            step={increment}
            format={(v) => formatWeight(v, set.unit)}
            entry={{ unit: set.unit }}
            onChange={(v) => onAdjust({ load: v - set.load })}
          />
        ) : null}
        <Stepper
          label={`${label} ${hold ? 'seconds' : 'reps'}`}
          value={set.reps}
          min={0}
          max={hold ? 600 : 500}
          step={hold ? 5 : 1}
          format={(v) => (hold ? `${v} s` : String(v))}
          entry={{ unit: hold ? 'seconds' : 'reps' }}
          onChange={(v) => onAdjust({ reps: v - set.reps })}
        />
        <button
          type="button"
          className={styles.done}
          aria-pressed={set.done}
          aria-label={set.done ? `Undo ${label} done` : `Mark done, ${label}`}
          disabled={blocked}
          title={blocked ? why : undefined}
          onClick={onToggleDone}
        >
          {set.done ? 'Done' : 'Mark done'}
        </button>
      </div>
      {blocked ? <p className={styles.why}>{why}</p> : null}
    </li>
  );
}
