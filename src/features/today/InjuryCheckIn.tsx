import { useLiveQuery } from 'dexie-react-hooks';
import { clearInjury, injuryName, setReviewDate } from '../../data/injury';
import { db } from '../../data/db';
import type { Injury } from '../../data/schemas';
import { addDays } from '../../domain/dates';
import { reviewDue } from '../../domain/injury';
import styles from './TodayScreen.module.css';

/** Days until the next check-in when an injury still hurts. */
export const STILL_SORE_DAYS = 14;

/** A check-in card for the oldest flagged item whose review date has come. */
export function InjuryCheckIn({ injuries, today }: { injuries: Injury[]; today: string }) {
  const custom = useLiveQuery(
    async () => ({
      lifts: await db.strengthExercises.toArray(),
      stretches: await db.stretchExercises.toArray(),
    }),
    [],
  );
  const all = reviewDue(injuries, today);
  const due = all[0];
  if (!due || !custom) return null;
  const name = injuryName(due, custom);
  return (
    <div className={styles.banner} role="status">
      <span>{`Check-in: how is ${name}?`}</span>
      {all.length > 1 ? <span>{`${all.length} are due.`}</span> : null}
      <button type="button" onClick={() => void setReviewDate(due.id, addDays(today, STILL_SORE_DAYS))}>
        Still sore
      </button>
      <button type="button" onClick={() => void clearInjury(due.id)}>
        Clear flag
      </button>
    </div>
  );
}
