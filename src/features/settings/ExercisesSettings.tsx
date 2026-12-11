import { useState } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db';
import {
  deleteCustomStrength,
  toggleFavorite,
  toggleHidden,
} from '../../data/strengthCustom';
import { STRENGTH_EXERCISES } from '../../data/seed';
import type { StrengthExercise } from '../../data/schemas';
import { Button } from '../../ui/Button';
import { Section } from '../../ui/Section';
import { InjuryCheckView } from '../../ui/InjuryCheck';
import { Sheet } from '../../ui/Sheet';
import { useInjuries, useSettings } from '../../ui/hooks';
import layout from '../../ui/layout.module.css';
import { CustomStrengthForm } from './CustomStrengthForm';
import { searchExercises } from './exerciseSearch';
import { SettingsPage } from './Page';
import styles from './ExercisesSettings.module.css';
import { Loading } from '../../ui/Loading';

const FOCUS: { value: StrengthExercise['focus']; label: string }[] = [
  { value: 'push', label: 'Push' },
  { value: 'pull', label: 'Pull' },
  { value: 'legs', label: 'Legs' },
  { value: 'core', label: 'Core' },
];

function List() {
  const settings = useSettings();
  const injuries = useInjuries();
  const custom = useLiveQuery(() => db.strengthExercises.toArray(), []);
  const [query, setQuery] = useState('');
  const [removing, setRemoving] = useState<StrengthExercise | null>(null);
  const [status, setStatus] = useState('');
  if (!settings || !custom || !injuries) return <Loading />;
  const flagged = new Set(injuries.filter((i) => i.kind === 'lift').map((i) => i.itemId));

  const favorites = new Set(settings.favoriteExercises);
  const hidden = new Set(settings.hiddenExercises);
  const all = searchExercises([...STRENGTH_EXERCISES, ...custom], query);

  return (
    <SettingsPage title="Exercises">
      <Section>
        <p className={layout.hint}>
          Favorites are picked first. Hidden exercises are never proposed, but you can
          still add one by hand. At home these apply to the exercise you would actually
          do, so favorite or hide the home version.
        </p>
        <input
          className={styles.search}
          type="search"
          aria-label="Search exercises"
          placeholder="Search by name or muscle"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Link to="new" className={layout.linkRow}>
          Add a custom exercise
        </Link>
        <Link to="/stretch/library" className={layout.linkRow}>
          Stretch library and custom stretches
        </Link>
      </Section>

      {FOCUS.map(({ value, label }) => {
        const rows = all.filter((e) => e.focus === value);
        if (rows.length === 0) return null;
        return (
          <Section title={label} key={value}>
            <ul className={styles.list}>
              {rows.map((e) => (
                <li key={e.id} className={hidden.has(e.id) ? styles.dim : undefined}>
                  <div className={styles.name}>
                    <strong>{e.name}</strong>
                    <span className={layout.hint}>
                      {e.kind === 'compound' ? 'Compound' : 'Isolation'}
                      {e.location === 'both' ? '' : `, ${e.location} only`}
                      {e.custom ? ', custom' : ''}
                    </span>
                  </div>
                  <div className={styles.actions}>
                    <Button
                      variant="secondary"
                      aria-pressed={favorites.has(e.id)}
                      aria-label={`Favorite ${e.name}`}
                      onClick={() => void toggleFavorite(e.id)}
                    >
                      {favorites.has(e.id) ? 'Favorited' : 'Favorite'}
                    </Button>
                    <Button
                      variant="secondary"
                      aria-pressed={hidden.has(e.id)}
                      aria-label={`Hide ${e.name}`}
                      onClick={() => void toggleHidden(e.id)}
                    >
                      {hidden.has(e.id) ? 'Hidden' : 'Hide'}
                    </Button>
                    <InjuryCheckView kind="lift" itemId={e.id} name={e.name} on={flagged.has(e.id)} />
                    {e.custom ? (
                      <>
                        <Link to={e.id} className={styles.link}>
                          Edit
                        </Link>
                        <Button variant="secondary" onClick={() => setRemoving(e)}>
                          Delete
                        </Button>
                      </>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          </Section>
        );
      })}
      {status ? <p role="alert">{status}</p> : null}
      {all.length === 0 ? <p>No exercise matches.</p> : null}

      <Sheet
        open={removing !== null}
        title="Delete this exercise?"
        onClose={() => setRemoving(null)}
      >
        <p>
          {removing?.name} is removed from the picker. Sets you logged with it stay in
          your history.
        </p>
        <div className={layout.actions}>
          <Button
            variant="danger"
            onClick={() => {
              const id = removing?.id;
              setRemoving(null);
              if (id)
                deleteCustomStrength(id).then(
                  () => setStatus(''),
                  (e: unknown) =>
                    setStatus(
                      e instanceof Error ? e.message : 'Could not delete this exercise.',
                    ),
                );
            }}
          >
            Delete exercise
          </Button>
          <Button variant="secondary" onClick={() => setRemoving(null)}>
            Cancel
          </Button>
        </div>
      </Sheet>
    </SettingsPage>
  );
}

export function ExercisesSettings() {
  return (
    <Routes>
      <Route index element={<List />} />
      <Route path="new" element={<CustomStrengthForm />} />
      <Route path=":id" element={<CustomStrengthForm />} />
    </Routes>
  );
}
