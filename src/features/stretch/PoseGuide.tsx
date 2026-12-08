import { posePair, type Pose, type Pt } from './pose';
import styles from './PoseGuide.module.css';

// Draws the two figures for a stretch. The art uses fixed colors on a light card, so it
// reads the same in the light and dark themes. React escapes the name in the label.

const points = (pts: Pt[]) => pts.map((p) => p.join(',')).join(' ');

function Limb({ pts, width, color }: { pts: Pt[]; width: number; color: string }) {
  return (
    <polyline
      points={points(pts)}
      fill="none"
      stroke={color}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

function Figure({ q }: { q: Pose }) {
  const [sx, sy] = q.s;
  const [px, py] = q.p;
  const dx = px - sx;
  const dy = py - sy;
  const len = Math.hypot(dx, dy);
  const nx = -dy / len;
  const ny = dx / len;
  const [hx, hy] = q.h;
  const torso = `M${sx + nx * 15} ${sy + ny * 15} L${sx - nx * 15} ${sy - ny * 15} L${px - nx * 12} ${py - ny * 12} L${px + nx * 12} ${py + ny * 12}Z`;

  return (
    <>
      <path d="M15 201H205" stroke="#c5d1bb" strokeWidth={2} />
      {q.legs.map((leg, i) => {
        const foot = leg[leg.length - 1];
        return (
          <g key={`leg${i}`}>
            <Limb pts={leg} width={18} color="#29443c" />
            <Limb pts={leg} width={14} color="#607f6c" />
            <ellipse cx={foot[0] + 4} cy={foot[1] + 3} rx={10} ry={4} fill="#29443c" />
          </g>
        );
      })}
      <path d={torso} fill="#315d42" stroke="#20362b" strokeWidth={2} />
      {q.spine ? (
        <path
          d={`M${sx} ${sy}Q110 ${q.spine === 'round' ? 78 : 140} ${px} ${py}`}
          fill="none"
          stroke="#8faa8b"
          strokeWidth={5}
        />
      ) : null}
      {q.arms.map((arm, i) => {
        const hand = arm[arm.length - 1];
        return (
          <g key={`arm${i}`}>
            <Limb pts={arm} width={12} color="#846553" />
            <Limb pts={arm} width={9} color="#d9b498" />
            <circle cx={hand[0]} cy={hand[1]} r={5} fill="#d9b498" />
          </g>
        );
      })}
      <Limb pts={[q.s, q.h]} width={9} color="#d9b498" />
      <ellipse
        cx={hx}
        cy={hy}
        rx={11}
        ry={14}
        fill="#d9b498"
        stroke="#846553"
        strokeWidth={1.5}
      />
      <path
        d={`M${hx - 10} ${hy - 4}Q${hx - 12} ${hy - 18} ${hx + 6} ${hy - 14}L${hx + 10} ${hy - 6}`}
        fill="#304437"
      />
      <circle cx={hx + 5} cy={hy - 1} r={1.2} fill="#304437" />
    </>
  );
}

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
          fill="#315d42"
          fontSize={13}
          fontFamily="sans-serif"
        >
          1 · SET UP
        </text>
        <text
          x={350}
          y={17}
          textAnchor="middle"
          fill="#315d42"
          fontSize={13}
          fontFamily="sans-serif"
        >
          {`2 · ${kind === 'Dynamic' ? 'MOVE / RETURN' : 'EASE INTO HOLD'}`}
        </text>
        <g transform="translate(0 23)">
          <Figure q={pair.a} />
        </g>
        <g transform="translate(240 23)">
          <Figure q={pair.b} />
        </g>
        <path d="M222 115h16m-5-5 5 5-5 5" stroke="#70824c" fill="none" strokeWidth={2} />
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
