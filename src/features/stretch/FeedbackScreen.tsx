import { useState } from 'react';
import { BANDS } from '../../data/seed';
import type { StretchFeedback } from '../../data/schemas';
import { saveFeedback } from '../../data/stretch';
import type { Rating } from '../../domain/stretch/bands';
import { Button } from '../../ui/Button';
import { Section } from '../../ui/Section';
import { Switch } from '../../ui/Switch';
import layout from '../../ui/layout.module.css';
import { bandForRegion, type StretchContext } from './plan';
import styles from './FeedbackScreen.module.css';

interface Props {
  ctx: StretchContext;
  region: number;
  regionTitle: string;
  week: number;
  today: string;
  onDone: () => void;
}

const CHOICES: { rating: Rating; label: string }[] = [
  { rating: 'easy', label: 'Too easy' },
  { rating: 'right', label: 'Just right' },
  { rating: 'hard', label: 'Too hard' },
];

/** After a session: one rating per region per week. It changes next week's band. */
export function FeedbackScreen({ ctx, region, regionTitle, week, today, onDone }: Props) {
  const [pain, setPain] = useState(false);
  const [savedRow, setSavedRow] = useState<StretchFeedback | null>(null);
  const saved = savedRow?.rating ?? null;
  const [error, setError] = useState('');

  async function rate(rating: Rating, painNow: boolean = pain) {
    setError('');
    try {
      setSavedRow(
        await saveFeedback({ week, region, rating, pain: painNow, date: today }),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save your rating.');
    }
  }

  // Use the rating just saved. The live data catches up a moment later, and reading it
  // here could show the old band for a split second.
  const withSaved: StretchContext = savedRow
    ? {
        ...ctx,
        feedback: [...ctx.feedback.filter((f) => f.id !== savedRow.id), savedRow],
      }
    : ctx;
  const nextBand = BANDS[bandForRegion(withSaved, region, week + 1, today)];

  return (
    <div className={styles.screen}>
      <h1>How did it feel?</h1>
      <p>Rate how hard the stretches were, rather than how tired you felt.</p>

      <Section>
        <div className={styles.choices} role="group" aria-label="Rating">
          {CHOICES.map((c) => (
            <Button
              key={c.rating}
              variant={saved === c.rating ? 'primary' : 'secondary'}
              aria-pressed={saved === c.rating}
              onClick={() => rate(c.rating)}
            >
              {c.label}
            </Button>
          ))}
        </div>
        <Switch
          label="I felt pain, pinching, or tingling."
          checked={pain}
          onChange={(value) => {
            setPain(value);
            // If a rating is already saved, save it again with the new pain answer.
            if (saved) void rate(saved, value);
          }}
        />
      </Section>

      {saved ? (
        <p className={layout.status} role="status">
          {`Rating saved for ${regionTitle}. Next week uses ${nextBand}.`}
        </p>
      ) : null}
      {error ? (
        <p className={layout.error} role="alert">
          {error}
        </p>
      ) : null}

      <p className={layout.hint}>
        Feedback changes next week, not today. Too easy moves one band up. Too hard moves
        one band down. Just right keeps the band. Pain also moves one band down. At the
        top band the plan keeps a controlled range and does not push deeper. Skip any
        painful stretch. Lasting symptoms need a physiotherapist.
      </p>

      <div className={styles.footer}>
        {saved ? (
          <Button onClick={onDone}>Done</Button>
        ) : (
          <Button variant="secondary" onClick={onDone}>
            Skip feedback
          </Button>
        )}
      </div>
    </div>
  );
}
