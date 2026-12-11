import { useState } from 'react';
import { Button } from '../../ui/Button';
import { matchesQuery } from '../../ui/matchesQuery';
import { SearchField } from '../../ui/SearchField';
import { HowTo } from './HowTo';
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
  const [query, setQuery] = useState('');
  const shown = candidates.filter((c) => matchesQuery(query, `${c.name} ${c.detail}`));
  const close = () => {
    setQuery('');
    onClose();
  };
  return (
    <Sheet open={open} title={title} onClose={close}>
      {candidates.length > 0 ? (
        <SearchField label="Search exercises" value={query} onChange={setQuery} />
      ) : null}
      {candidates.length === 0 ? (
        <p role="status">{emptyText}</p>
      ) : shown.length === 0 ? (
        <p role="status">No exercises match.</p>
      ) : (
        <ul className={layout.list} aria-label="Exercises">
          {shown.map((c) => (
            <li key={c.id}>
              <button type="button" className={styles.pick} onClick={() => {
                  setQuery('');
                  onPick(c.id);
                }}>
                <span className={styles.name}>{c.name}</span>
                <span className={styles.meta}>{c.detail}</span>
              </button>
              <HowTo id={c.id} name={c.name} />
            </li>
          ))}
        </ul>
      )}
      <Button variant="secondary" onClick={close}>
        Cancel
      </Button>
    </Sheet>
  );
}
