import styles from './charts.module.css';

interface Props {
  label: string;
  done: number;
  target: number;
  color: 'lift' | 'stretch';
}

const SIZE = 84;
const R = 34;
const C = 2 * Math.PI * R;

/** Done over target for one week. The ring stops at full when the target is passed. */
export function Ring({ label, done, target, color }: Props) {
  const share = target > 0 ? Math.min(1, done / target) : 0;
  const text = target > 0 ? `${done} of ${target}` : 'No target';
  return (
    <figure className={styles.ring}>
      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className={styles.ringSvg}
        role="img"
        aria-label={`${label}: ${text}`}
      >
        <circle cx={SIZE / 2} cy={SIZE / 2} r={R} className={styles.ringTrack} />
        {share > 0 ? (
          <circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={R}
            className={styles.ringFill}
            stroke={`var(--series-${color})`}
            strokeDasharray={`${share * C} ${C}`}
            transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
          />
        ) : null}
        <text
          x={SIZE / 2}
          y={SIZE / 2}
          textAnchor="middle"
          dominantBaseline="middle"
          className={`${styles.ringText} num`}
        >
          {target > 0 ? `${done}/${target}` : done}
        </text>
      </svg>
      <figcaption>{label}</figcaption>
    </figure>
  );
}
