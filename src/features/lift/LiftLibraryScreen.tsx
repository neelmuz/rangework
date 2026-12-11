import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { allStrengthExercises } from '../../data/seed';
import { Button } from '../../ui/Button';
import { InjuryCheck } from '../../ui/InjuryCheck';
import { Loading } from '../../ui/Loading';
import { Sheet } from '../../ui/Sheet';
import { SearchField } from '../../ui/SearchField';
import { matchesQuery } from '../../ui/matchesQuery';
import layout from '../../ui/layout.module.css';
import libraryStyles from '../stretch/LibraryScreen.module.css';
import { LiftDetailsBody } from './HowTo';
import { muscleLine } from './muscleLine';

/** Every exercise with its picture and cues, like the stretch library. */
export function LiftLibraryScreen() {
  const all = useLiveQuery(() => allStrengthExercises(), []);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<string | null>(null);

  const sorted = useMemo(
    () => (all ? [...all].sort((a, b) => a.name.localeCompare(b.name)) : []),
    [all],
  );
  const shown = useMemo(
    () =>
      sorted.filter((e) =>
        matchesQuery(
          query,
          `${e.name} ${muscleLine(e.primaryMuscles)} ${e.equipment.join(' ').replace(/_/g, ' ')}`,
        ),
      ),
    [sorted, query],
  );
  if (!all) return <Loading />;
  const current = open ? sorted.find((e) => e.id === open) : undefined;

  return (
    <div className={layout.page}>
      <div>
        <Link to="/lift" className={layout.back}>
          Back to lift
        </Link>
        <h1>Exercise library</h1>
        <p>{`${sorted.length} exercises. Tap one for a picture and cues.`}</p>
      </div>

      <div className={libraryStyles.tools}>
        <SearchField label="Search exercises" value={query} onChange={setQuery} />
      </div>

      {shown.length === 0 ? (
        <p role="status">No exercises match that search.</p>
      ) : (
        <ul className={layout.list} aria-label="Exercises">
          {shown.map((e) => (
            <li key={e.id}>
              <button type="button" className={libraryStyles.item} onClick={() => setOpen(e.id)}>
                <span className={libraryStyles.name}>{e.name}</span>
                <span className={libraryStyles.meta}>
                  {muscleLine(e.primaryMuscles)}
                  {e.custom ? ' · Custom' : ''}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <Sheet open={current !== undefined} title={current?.name ?? 'Exercise'} onClose={() => setOpen(null)}>
        {current ? <LiftDetailsBody exercise={current} /> : null}
        {current ? <InjuryCheck kind="lift" itemId={current.id} name={current.name} /> : null}
        <Button variant="secondary" onClick={() => setOpen(null)}>
          Close
        </Button>
      </Sheet>
    </div>
  );
}
