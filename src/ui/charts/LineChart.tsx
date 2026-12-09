import { useState } from 'react';
import { DataTable } from './DataTable';
import { dateScale, niceTicks, shortDate } from './scale';
import styles from './charts.module.css';

export interface LinePoint {
  date: string;
  value: number;
}

interface Props {
  /** Names the chart for screen readers and the table, for example "Estimated 1RM". */
  label: string;
  points: LinePoint[];
  /** How a value reads, for example "105 lb". */
  format: (value: number) => string;
  color: 'lift' | 'stretch';
  /** Fix the vertical range, for example 0 to 3 for a band. */
  yRange?: { min: number; max: number; ticks?: number[] };
  /** A short label for the vertical axis when `format` is too long to fit. */
  tickFormat?: (value: number) => string;
}

const W = 320;
const H = 180;
const PAD = { left: 44, right: 14, top: 12, bottom: 28 };

/** One series over time. Tap, hover or focus a marker to read its value. */
export function LineChart({ label, points, format, color, yRange, tickFormat }: Props) {
  const [picked, setPicked] = useState<number | null>(null);
  if (points.length === 0) return null;

  const values = points.map((p) => p.value);
  const ticks =
    yRange?.ticks ??
    niceTicks(yRange?.min ?? Math.min(...values), yRange?.max ?? Math.max(...values));
  const lo = ticks[0];
  const hi = ticks[ticks.length - 1];
  const x = dateScale(points.map((p) => p.date));
  const px = (iso: string) => PAD.left + x(iso) * (W - PAD.left - PAD.right);
  const py = (v: number) =>
    PAD.top + (1 - (v - lo) / (hi - lo || 1)) * (H - PAD.top - PAD.bottom);
  const active = picked ?? points.length - 1;
  const stroke = `var(--series-${color})`;
  const path = points
    .map((p, i) => `${i ? 'L' : 'M'}${px(p.date)} ${py(p.value)}`)
    .join(' ');

  return (
    <figure className={styles.figure}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className={styles.svg}
        role="img"
        aria-label={`${label}. ${points.length} points. Latest ${format(points[points.length - 1].value)} on ${shortDate(points[points.length - 1].date)}.`}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line
              className={styles.grid}
              x1={PAD.left}
              x2={W - PAD.right}
              y1={py(t)}
              y2={py(t)}
            />
            <text
              className={styles.axis}
              x={PAD.left - 6}
              y={py(t)}
              textAnchor="end"
              dominantBaseline="middle"
            >
              {(tickFormat ?? format)(t)}
            </text>
          </g>
        ))}
        <text className={styles.axis} x={PAD.left} y={H - 8} textAnchor="start">
          {shortDate(points[0].date)}
        </text>
        {points.length > 1 ? (
          <text className={styles.axis} x={W - PAD.right} y={H - 8} textAnchor="end">
            {shortDate(points[points.length - 1].date)}
          </text>
        ) : null}
        {points.length > 1 ? (
          <path d={path} className={styles.line} stroke={stroke} />
        ) : null}
        {points.map((p, i) => (
          <g
            key={p.date}
            tabIndex={0}
            role="button"
            aria-label={`${shortDate(p.date)}: ${format(p.value)}`}
            onClick={() => setPicked(i)}
            onPointerEnter={() => setPicked(i)}
            onFocus={() => setPicked(i)}
            className={styles.hit}
          >
            <circle cx={px(p.date)} cy={py(p.value)} r={16} fill="transparent" />
            <circle
              cx={px(p.date)}
              cy={py(p.value)}
              r={i === active ? 5 : 4}
              fill={stroke}
              className={styles.marker}
            />
          </g>
        ))}
      </svg>
      <figcaption className={`${styles.readout} num`} aria-live="polite">
        {shortDate(points[active].date)}: {format(points[active].value)}
      </figcaption>
      <DataTable
        caption={label}
        columns={['Date', label]}
        rows={points.map((p) => [shortDate(p.date), format(p.value)])}
      />
    </figure>
  );
}
