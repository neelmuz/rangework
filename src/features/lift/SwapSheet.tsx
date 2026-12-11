import { useState } from 'react';
import { Button } from '../../ui/Button';
import { Sheet } from '../../ui/Sheet';
import layout from '../../ui/layout.module.css';
import {
  GROUP_LIMIT,
  groupLabel,
  groupOf,
  groupsWithFit,
  inGroup,
  similarTo,
  type MuscleGroupKey,
  type SwapItem,
} from '../../domain/strength/swap';
import { matchesQuery } from '../../ui/matchesQuery';
import { SearchField } from '../../ui/SearchField';
import styles from './LiftScreen.module.css';

export interface SwapOption extends SwapItem {
  name: string;
  kind: 'compound' | 'isolation';
}

interface Props {
  open: boolean;
  /** The exercise being replaced. */
  current: SwapItem & { name: string };
  /** Everything that fits this place and equipment, best choice first, without the list. */
  pool: readonly SwapOption[];
  onPick: (id: string) => void;
  onClose: () => void;
}

/**
 * Swap in two steps. First a short list of the same muscle. Then, if you want to work
 * something else, six or seven plain groups, and a few exercises for the group you tap.
 */
export function SwapSheet({ open, current, pool, onPick, onClose }: Props) {
  const [group, setGroup] = useState<MuscleGroupKey | 'choose' | null>(null);
  const [all, setAll] = useState(false);
  const [query, setQuery] = useState('');
  const close = () => {
    setGroup(null);
    setAll(false);
    setQuery('');
    onClose();
  };
  const pick = (id: string) => {
    setGroup(null);
    setAll(false);
    setQuery('');
    onPick(id);
  };
  const same = groupOf(current);
  const similar = similarTo(current, pool);

  const row = (o: SwapOption, why: string) => (
    <li key={o.id}>
      <button type="button" className={styles.pick} onClick={() => pick(o.id)}>
        <span className={styles.name}>{o.name}</span>
        <span className={styles.meta}>{why}</span>
      </button>
    </li>
  );

  let body;
  if (group === 'choose') {
    body = (
      <>
        <p className={layout.hint}>Which muscle do you want to work instead?</p>
        <ul className={layout.list} aria-label="Muscles">
          {groupsWithFit(pool).map((g) => (
            <li key={g.key}>
              <button
                type="button"
                className={styles.pick}
                onClick={() => {
                  setGroup(g.key);
                  setAll(false);
                }}
              >
                <span className={styles.name}>{g.label}</span>
              </button>
            </li>
          ))}
        </ul>
        <Button variant="secondary" onClick={() => setGroup(null)}>
          Back
        </Button>
      </>
    );
  } else if (group) {
    const list = inGroup(pool, group).filter((o) => matchesQuery(query, o.name));
    const searching = query.trim() !== '';
    const shown = all || searching ? list : list.slice(0, GROUP_LIMIT);
    body = (
      <>
        <p className={layout.hint}>{groupLabel(group)} exercises</p>
        <SearchField label="Search exercises" value={query} onChange={setQuery} />
        {searching && list.length === 0 ? <p role="status">No exercises match.</p> : null}
        <ul className={layout.list} aria-label="Exercises">
          {shown.map((o) => row(o, o.kind === 'compound' ? 'Compound' : 'Isolation'))}
        </ul>
        {!all && !searching && list.length > GROUP_LIMIT ? (
          <Button variant="secondary" onClick={() => setAll(true)}>
            Show more
          </Button>
        ) : null}
        <Button variant="secondary" onClick={() => setGroup('choose')}>
          Back
        </Button>
      </>
    );
  } else {
    body = (
      <>
        {similar.length > 0 ? (
          <>
            <p className={layout.hint}>Similar to {current.name}</p>
            <ul className={layout.list} aria-label="Similar exercises">
              {similar.map((o) =>
                row(o, `Also ${groupLabel(groupOf(o)!).toLowerCase()}`),
              )}
            </ul>
          </>
        ) : (
          <p role="status">
            {same ? 'No similar exercise fits this place.' : 'No similar exercise found.'}
          </p>
        )}
        <Button variant="secondary" onClick={() => setGroup('choose')}>
          Work a different muscle
        </Button>
        <Button variant="secondary" onClick={close}>
          Cancel
        </Button>
      </>
    );
  }

  return (
    <Sheet open={open} title="Swap exercise" onClose={close}>
      {body}
    </Sheet>
  );
}
