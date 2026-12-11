import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { allStrengthExercises } from '../../data/seed';
import type { StrengthExercise } from '../../data/schemas';
import layout from '../../ui/layout.module.css';
import { LiftGuide } from './LiftGuide';
import { moveIdFor } from './liftPose';
import { muscleLine } from './muscleLine';
import styles from './HowTo.module.css';

const words = (s: string) => s.replace(/_/g, ' ');

/** The picture, the cues, the muscles and the equipment for one lift. */
export function LiftDetailsBody({ exercise }: { exercise: StrengthExercise }) {
  return (
    <div className={styles.body}>
      <LiftGuide
        move={moveIdFor(exercise)}
        name={exercise.name}
        equipment={exercise.equipment}
      />
      {exercise.cues.length > 0 ? (
        <ul className={layout.list}>
          {exercise.cues.map((cue) => (
            <li key={cue}>{cue}</li>
          ))}
        </ul>
      ) : null}
      <p>{`Works: ${muscleLine(exercise.primaryMuscles) || words(exercise.primaryMuscles.join(', '))}`}</p>
      <p>{`Equipment: ${exercise.equipment.map(words).join(', ')}`}</p>
    </div>
  );
}

function HowToBody({ id }: { id: string }) {
  const all = useLiveQuery(() => allStrengthExercises(), []);
  const exercise = all?.find((e) => e.id === id);
  if (!all) return <p role="status">Loading.</p>;
  if (!exercise) return <p role="status">No how-to for this exercise.</p>;
  return <LiftDetailsBody exercise={exercise} />;
}

/** A "How to" button that opens the picture and cues right under it. */
export function HowTo({ id, name }: { id: string; name: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={styles.wrap}>
      <button
        type="button"
        className={styles.toggle}
        aria-expanded={open}
        aria-label={`${open ? 'Hide how to' : 'How to'}: ${name}`}
        onClick={() => setOpen((o) => !o)}
      >
        {open ? 'Hide how to' : 'How to'}
      </button>
      {open ? <HowToBody id={id} /> : null}
    </div>
  );
}
