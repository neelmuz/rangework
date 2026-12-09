import { formatClock } from '../../domain/stretch/timer';
import { Button } from '../../ui/Button';
import styles from './SessionRoute.module.css';

interface Props {
  remaining: number;
  /** What the rest follows, for example "Set 2". */
  after: string;
  onAddThirty: () => void;
  onSkip: () => void;
}

/** The rest timer: big digits, +30 s and skip. It says so when the rest is over. */
export function RestDock({ remaining, after, onAddThirty, onSkip }: Props) {
  const over = remaining <= 0;
  return (
    <div className={styles.rest}>
      <div>
        <div className={styles.restLabel}>
          {over ? 'Rest is over' : `Rest after ${after}`}
        </div>
        {/* A timer role does not announce every second. The status below speaks once. */}
        <div
          role="timer"
          aria-label="Rest time left"
          className={`${styles.restClock} num`}
        >
          {formatClock(remaining)}
        </div>
        <p role="status" className={styles.srOnly}>
          {over ? 'Rest is over.' : `Rest started after ${after}.`}
        </p>
      </div>
      <div className={styles.restButtons}>
        <Button variant="secondary" onClick={onAddThirty}>
          +30 s
        </Button>
        <Button variant="secondary" onClick={onSkip}>
          {over ? 'Close' : 'Skip'}
        </Button>
      </div>
    </div>
  );
}
