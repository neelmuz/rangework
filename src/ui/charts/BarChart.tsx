import { DataTable } from './DataTable';
import styles from './charts.module.css';

export interface Bar {
  label: string;
  value: number;
}

interface Props {
  label: string;
  bars: Bar[];
  color: 'lift' | 'stretch';
  /** A reference line, for example 10 sets. */
  reference?: { value: number; label: string };
  unit: string;
}

const W = 320;
const ROW = 28;
const LEFT = 92;
const RIGHT = 36;

/** Horizontal bars from zero, with an optional reference line. */
export function BarChart({ label, bars, color, reference, unit }: Props) {
  if (bars.length === 0) return null;
  const top = 16;
  const H = top + bars.length * ROW + 4;
  const max = Math.max(reference?.value ?? 0, ...bars.map((b) => b.value), 1);
  const px = (v: number) => LEFT + (v / max) * (W - LEFT - RIGHT);
  const fill = `var(--series-${color})`;

  return (
    <figure className={styles.figure}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className={styles.svg}
        role="img"
        aria-label={`${label}. ${bars.map((b) => `${b.label} ${b.value}`).join(', ')}.${reference ? ` Reference ${reference.value} ${reference.label}.` : ''}`}
      >
        {bars.map((b, i) => {
          const y = top + i * ROW;
          const width = Math.max(0, px(b.value) - LEFT);
          return (
            <g key={b.label}>
              <text
                className={styles.axis}
                x={LEFT - 8}
                y={y + ROW / 2 - 1}
                textAnchor="end"
                dominantBaseline="middle"
              >
                {b.label}
              </text>
              {width > 0 ? (
                <path
                  d={`M${LEFT} ${y + 3} H${LEFT + width - 4} a4 4 0 0 1 4 4 v${ROW - 14} a4 4 0 0 1 -4 4 H${LEFT} Z`}
                  fill={fill}
                >
                  <title>{`${b.label}: ${b.value} ${unit}`}</title>
                </path>
              ) : null}
              <text
                className={`${styles.value} num`}
                x={LEFT + width + 6}
                y={y + ROW / 2 - 1}
                dominantBaseline="middle"
              >
                {b.value}
              </text>
            </g>
          );
        })}
        {reference ? (
          <g>
            <line
              className={styles.reference}
              x1={px(reference.value)}
              x2={px(reference.value)}
              y1={top - 4}
              y2={H - 2}
            />
            <text
              className={styles.axis}
              x={px(reference.value)}
              y={8}
              textAnchor="middle"
            >
              {reference.label}
            </text>
          </g>
        ) : null}
      </svg>
      <DataTable
        caption={label}
        columns={['Group', unit]}
        rows={bars.map((b) => [b.label, b.value])}
      />
    </figure>
  );
}
