import { clearInjury, injuryName, setReviewDate } from '../../data/injury';
import { Button } from '../../ui/Button';
import { Section } from '../../ui/Section';
import { Loading } from '../../ui/Loading';
import { useInjuries } from '../../ui/hooks';
import layout from '../../ui/layout.module.css';
import { SettingsPage } from './Page';
import styles from './InjurySettings.module.css';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../data/db';

/** Settings > Injuries: every flagged exercise and stretch, with a review date and a Clear button. */
export function InjurySettings() {
  const injuries = useInjuries();
  const custom = useLiveQuery(
    async () => ({
      lifts: await db.strengthExercises.toArray(),
      stretches: await db.stretchExercises.toArray(),
    }),
    [],
  );
  if (!injuries || !custom) return <Loading />;

  const nameOf = (kind: 'lift' | 'stretch', id: string) =>
    injuryName({ kind, itemId: id }, { lifts: custom.lifts, stretches: custom.stretches });
  const sorted = [...injuries].sort(
    (a, b) => a.kind.localeCompare(b.kind) || nameOf(a.kind, a.itemId).localeCompare(nameOf(b.kind, b.itemId)),
  );

  return (
    <SettingsPage title="Injuries">
      <Section>
        <p className={layout.hint}>
          A flagged exercise or stretch is swapped for another that works the same muscle.
          If nothing else fits, it stays with easier guidance. Flags last until you clear
          them. A review date brings up a check-in on Today.
        </p>
        <p className={layout.hint}>
          To flag one, use the checkbox under Settings, Exercises, or in a stretch’s details.
        </p>
      </Section>
      {sorted.length === 0 ? (
        <p role="status">Nothing is flagged.</p>
      ) : (
        <Section title="Flagged">
          <ul className={styles.list} aria-label="Flagged items">
            {sorted.map((i) => {
              const name = nameOf(i.kind, i.itemId);
              return (
                <li key={i.id}>
                  <div className={styles.name}>
                    <strong>{name}</strong>
                    <span className={layout.hint}>
                      {i.kind === 'lift' ? 'Exercise' : 'Stretch'}, flagged {i.flaggedOn}
                    </span>
                  </div>
                  <label className={styles.review}>
                    <span>Review on</span>
                    <input
                      type="date"
                      aria-label={`Review date for ${name}`}
                      value={i.reviewOn ?? ''}
                      onChange={(e) => void setReviewDate(i.id, e.target.value || undefined)}
                    />
                  </label>
                  <Button
                    variant="secondary"
                    aria-label={`Clear ${name}`}
                    onClick={() => void clearInjury(i.id)}
                  >
                    Clear
                  </Button>
                </li>
              );
            })}
          </ul>
        </Section>
      )}
    </SettingsPage>
  );
}
