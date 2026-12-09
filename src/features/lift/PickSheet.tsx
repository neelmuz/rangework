import { Button } from '../../ui/Button';
import { Sheet } from '../../ui/Sheet';
import layout from '../../ui/layout.module.css';
import styles from './LiftScreen.module.css';

export interface Candidate {
  id: string;
  name: string;
  detail: string;
}

interface Props {
  open: boolean;
  title: string;
  candidates: Candidate[];
  emptyText: string;
  onPick: (id: string) => void;
  onClose: () => void;
}

/** A bottom sheet that lists exercises to add or swap in. */
export function PickSheet({
  open,
  title,
  candidates,
  emptyText,
  onPick,
  onClose,
}: Props) {
  return (
    <Sheet open={open} title={title} onClose={onClose}>
      {candidates.length === 0 ? (
        <p role="status">{emptyText}</p>
      ) : (
        <ul className={layout.list} aria-label="Exercises">
          {candidates.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                className={styles.pick}
                aria-label={`Use ${c.name}`}
                onClick={() => onPick(c.id)}
              >
                <span className={styles.name}>{c.name}</span>
                <span className={styles.meta}>{c.detail}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <Button variant="secondary" onClick={onClose}>
        Cancel
      </Button>
    </Sheet>
  );
}
