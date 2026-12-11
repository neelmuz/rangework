import { useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { deleteCustomStretch } from '../../data/stretch';
import { Button } from '../../ui/Button';
import { InjuryCheck } from '../../ui/InjuryCheck';
import { Sheet } from '../../ui/Sheet';
import layout from '../../ui/layout.module.css';
import { useStretchContext } from './hooks';
import { PoseGuide } from './PoseGuide';
import { libraryItems, searchLibrary, type StretchDetails } from './plan';
import styles from './LibraryScreen.module.css';
import { Loading } from '../../ui/Loading';

/** Cues, notes and source for one stretch. Used by the library and the editor. */
export function StretchDetailsBody({ item }: { item: StretchDetails }) {
  return (
    <>
      <PoseGuide id={item.pose} name={item.name} kind={item.kind} />
      <ul className={layout.list}>
        {item.cues.map((cue) => (
          <li key={cue}>{cue}</li>
        ))}
      </ul>
      {item.feel ? <p>{`You should feel: ${item.feel}`}</p> : null}
      {item.easy ? <p>{`Easier: ${item.easy}`}</p> : null}
      {item.avoid ? <p>{`Avoid: ${item.avoid}`}</p> : null}
      {item.source ? (
        <p>
          <a href={item.source.url} target="_blank" rel="noopener noreferrer">
            {item.source.label}
          </a>
        </p>
      ) : null}
    </>
  );
}

export function LibraryScreen() {
  const ctx = useStretchContext();
  const searchId = useId();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [problem, setProblem] = useState('');

  const items = useMemo(() => libraryItems(ctx?.custom ?? []), [ctx?.custom]);
  const shown = useMemo(() => searchLibrary(items, query), [items, query]);

  if (!ctx) return <Loading />;

  const current = open ? items.find((i) => i.id === open) : undefined;

  async function remove() {
    if (!current) return;
    setProblem('');
    try {
      await deleteCustomStretch(current.id);
      setConfirmDelete(false);
      setOpen(null);
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'Could not delete this stretch.');
    }
  }

  return (
    <div className={layout.page}>
      <div>
        <Link to="/stretch" className={layout.back}>
          Back to stretch
        </Link>
        <h1>Stretch library</h1>
        <p>{items.length} stretches. Tap one for cues and notes.</p>
      </div>

      <div className={styles.tools}>
        <label htmlFor={searchId} className={layout.fieldLabel}>
          Search stretches
        </label>
        <input
          id={searchId}
          type="search"
          value={query}
          autoComplete="off"
          onChange={(e) => setQuery(e.target.value)}
        />
        <Link to="/stretch/library/new" className={layout.linkRow}>
          Add a custom stretch
        </Link>
      </div>

      {shown.length === 0 ? (
        <p role="status">No stretches match that search.</p>
      ) : (
        <ul className={layout.list} aria-label="Stretches">
          {shown.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className={styles.item}
                onClick={() => setOpen(item.id)}
              >
                <span className={styles.name}>{item.name}</span>
                <span className={styles.meta}>
                  {item.target}
                  {item.custom ? ' · Custom' : ''}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <Sheet
        open={current !== undefined}
        title={current?.name ?? 'Stretch'}
        onClose={() => setOpen(null)}
      >
        {current ? <StretchDetailsBody item={current} /> : null}
        {current ? <InjuryCheck kind="stretch" itemId={current.id} name={current.name} /> : null}
        {problem ? (
          <p className={layout.error} role="alert">
            {problem}
          </p>
        ) : null}
        <div className={layout.actions}>
          {current?.custom ? (
            <Button variant="danger" onClick={() => setConfirmDelete(true)}>
              Delete this stretch
            </Button>
          ) : null}
          <Button variant="secondary" onClick={() => setOpen(null)}>
            Close
          </Button>
        </div>
      </Sheet>

      <Sheet
        open={confirmDelete}
        title="Delete this stretch?"
        onClose={() => setConfirmDelete(false)}
      >
        <p>
          {current?.name} is removed from the library and from any routine you edited.
          This cannot be undone.
        </p>
        <div className={layout.actions}>
          <Button variant="danger" onClick={() => void remove()}>
            Delete
          </Button>
          <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
            Cancel
          </Button>
        </div>
      </Sheet>
    </div>
  );
}
