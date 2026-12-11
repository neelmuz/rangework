import { Figure } from '../../ui/figure/Figure';
import { posePair } from './pose';
import styles from './PoseGuide.module.css';

// Draws the two figures for a stretch. The figures use the theme tokens, so they follow the
// color preset and theme. React escapes the name in the label.

interface Props {
  /** Stretch id. Custom and unknown ids draw a plain standing figure. */
  id: string;
  name: string;
  kind: 'Hold' | 'Dynamic';
  /** Show the view and form cue under the picture. */
  showCue?: boolean;
}

export function PoseGuide({ id, name, kind, showCue = true }: Props) {
  const pair = posePair(id);
  return (
    <figure className={styles.figure}>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 460 245"
        role="img"
        aria-label={`${name}: setup and stretch positions`}
        className={styles.svg}
      >
        <text
          x={110}
          y={17}
          textAnchor="middle"
          fill="var(--muted)"
          fontSize={13}
          fontFamily="sans-serif"
        >
          1 · SET UP
        </text>
        <text
          x={350}
          y={17}
          textAnchor="middle"
          fill="var(--muted)"
          fontSize={13}
          fontFamily="sans-serif"
        >
          {`2 · ${kind === 'Dynamic' ? 'MOVE / RETURN' : 'EASE INTO HOLD'}`}
        </text>
        <g transform="translate(0 23)">
          <Figure pose={pair.a} />
        </g>
        <g transform="translate(240 23)">
          <Figure pose={pair.b} />
        </g>
        <path d="M222 115h16m-5-5 5 5-5 5" stroke="var(--muted)" fill="none" strokeWidth={2} />
      </svg>
      {showCue ? (
        <figcaption className={styles.caption}>
          <span>{pair.view}</span>
          <span>{pair.cue}</span>
        </figcaption>
      ) : null}
    </figure>
  );
}
