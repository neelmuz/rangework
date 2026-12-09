import type { WeekStart } from '../../config/app';
import type { DayKind, GridDay } from '../../domain/progress';
import { shortDate } from './scale';
import styles from './charts.module.css';

interface Props {
  label: string;
  rows: GridDay[][];
  kinds: Map<string, DayKind>;
  today: string;
  weekStart: WeekStart;
}

const W = 320;
const CELL = W / 7;
const HEAD = 18;
const R = 11;
const LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

const KIND_TEXT: Record<DayKind, string> = {
  lift: 'lift',
  stretch: 'stretch',
  both: 'lift and stretch',
};

/**
 * A month of days. A dot marks each day with a session: orange for lift, blue for stretch,
 * and a dot split along the diagonal for both. Day numbers stay in text ink.
 */
export function CalendarHeatmap({ label, rows, kinds, today, weekStart }: Props) {
  const heads = weekStart === 'sunday' ? [LETTERS[6], ...LETTERS.slice(0, 6)] : LETTERS;
  const H = HEAD + rows.length * CELL;
  const half = `M${-R} 0 A${R} ${R} 0 0 1 ${R} 0 Z`;
  const summary = [...kinds.entries()]
    .filter(([d]) => rows.some((r) => r.some((c) => c.inMonth && c.date === d)))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([d, k]) => `${shortDate(d)} ${KIND_TEXT[k]}`)
    .join(', ');

  return (
    <figure className={styles.figure}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className={styles.svg}
        role="img"
        aria-label={`${label}. ${summary || 'No sessions this month'}.`}
      >
        {heads.map((h, i) => (
          <text
            key={i}
            className={styles.axis}
            x={i * CELL + CELL / 2}
            y={10}
            textAnchor="middle"
          >
            {h}
          </text>
        ))}
        {rows.map((row, r) =>
          row.map((cell, c) => {
            const cx = c * CELL + CELL / 2;
            const cy = HEAD + r * CELL + CELL / 2;
            const kind = kinds.get(cell.date);
            return (
              <g key={cell.date} opacity={cell.inMonth ? 1 : 0.35}>
                {cell.date === today ? (
                  <rect
                    x={c * CELL + 2}
                    y={HEAD + r * CELL + 2}
                    width={CELL - 4}
                    height={CELL - 4}
                    rx={10}
                    className={styles.today}
                  />
                ) : null}
                <text
                  className={`${styles.dayNum} num`}
                  x={c * CELL + 6}
                  y={HEAD + r * CELL + 12}
                >
                  {Number(cell.date.slice(8))}
                </text>
                {kind ? (
                  <g transform={`translate(${cx} ${cy + 4})`}>
                    <title>{`${shortDate(cell.date)}: ${KIND_TEXT[kind]}`}</title>
                    {kind === 'both' ? (
                      <>
                        <path
                          d={half}
                          transform="rotate(-45)"
                          fill="var(--series-lift)"
                        />
                        <path
                          d={half}
                          transform="rotate(135)"
                          fill="var(--series-stretch)"
                        />
                        <circle r={R} fill="none" className={styles.dotRing} />
                      </>
                    ) : (
                      <circle
                        r={R}
                        fill={`var(--series-${kind})`}
                        className={styles.dotRing}
                      />
                    )}
                  </g>
                ) : null}
              </g>
            );
          }),
        )}
      </svg>
      <ul className={styles.legend} aria-label="Legend">
        <li>
          <span className={styles.swatch} style={{ background: 'var(--series-lift)' }} />{' '}
          Lift
        </li>
        <li>
          <span
            className={styles.swatch}
            style={{ background: 'var(--series-stretch)' }}
          />{' '}
          Stretch
        </li>
        <li>
          <span
            className={styles.swatch}
            style={{
              background:
                'linear-gradient(135deg, var(--series-lift) 50%, var(--series-stretch) 50%)',
            }}
          />{' '}
          Both
        </li>
      </ul>
    </figure>
  );
}
