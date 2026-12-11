import { Figure } from '../../ui/figure/Figure';
import type { Pose, Pt } from '../../ui/figure/types';
import { moveOf, type Move, type MoveId } from './liftPose';
import styles from '../stretch/PoseGuide.module.css';

// Start and finish pictures for a lift. The body is the same rig as the stretch figures. The
// bench and bar are drawn in muted tones, and weights in the ink color.

const SCENE = 'color-mix(in srgb, var(--muted) 55%, var(--card))';

function Scene({ move }: { move: Move }) {
  return (
    <g fill={SCENE} stroke={SCENE}>
      {move.scene.map((s, i) =>
        s.t === 'rect' ? (
          <rect key={i} x={s.x} y={s.y} width={s.w} height={s.h} rx={3} stroke="none" />
        ) : (
          <line key={i} x1={s.a[0]} y1={s.a[1]} x2={s.b[0]} y2={s.b[1]} strokeWidth={s.w} strokeLinecap="round" />
        ),
      )}
    </g>
  );
}

const WEIGHT_R: Record<string, number> = { barbell: 15, dumbbell: 10, kettlebell: 11 };

function Gear({ move, pose, equipment }: { move: Move; pose: Pose; equipment: readonly string[] }) {
  const weight = ['barbell', 'kettlebell', 'dumbbell'].find((e) => equipment.includes(e));
  const hand = (arm: Pt[]) => arm[arm.length - 1]!;
  const items = [];
  if (weight && move.load === 'hands') {
    const near = hand(pose.arms[pose.arms.length - 1]!);
    const far = hand(pose.arms[0]!);
    if (weight === 'barbell') {
      // A bar between the hands, with a plate at the near end.
      items.push(
        <line key="bar" x1={far[0]} y1={far[1]} x2={near[0]} y2={near[1]} stroke="var(--ink)" strokeWidth={4} strokeLinecap="round" />,
      );
    } else if (Math.hypot(far[0] - near[0], far[1] - near[1]) > 1) {
      items.push(
        <circle key="wf" cx={far[0]} cy={far[1]} r={WEIGHT_R[weight]! - 1} fill="var(--ink)" fillOpacity={0.6} stroke="var(--card)" strokeWidth={2} />,
      );
    }
    items.push(
      <circle key="w" cx={near[0]} cy={near[1]} r={WEIGHT_R[weight]} fill="var(--ink)" stroke="var(--card)" strokeWidth={2} />,
    );
  }
  if (weight && move.load === 'hips') {
    items.push(
      <circle key="w" cx={pose.p[0]} cy={pose.p[1] - 8} r={WEIGHT_R[weight]} fill="var(--ink)" stroke="var(--card)" strokeWidth={2} />,
    );
  }
  const line = equipment.includes('cable') || equipment.includes('bands');
  if (line && move.anchor && move.anchor.length > 0) {
    const arms = pose.arms.slice().reverse();
    move.anchor.forEach((a, i) => {
      const h = hand(arms[i] ?? arms[0]!);
      items.push(
        <line
          key={`l${i}`}
          x1={h[0]}
          y1={h[1]}
          x2={a[0]}
          y2={a[1]}
          stroke="var(--muted)"
          strokeWidth={2}
          strokeDasharray={equipment.includes('bands') ? '5 4' : undefined}
        />,
        <circle key={`h${i}`} cx={h[0]} cy={h[1]} r={4} fill="var(--ink)" />,
      );
    });
  }
  return <>{items}</>;
}

interface Props {
  move: MoveId;
  name: string;
  equipment: readonly string[];
  showCue?: boolean;
}

export function LiftGuide({ move: id, name, equipment, showCue = true }: Props) {
  const move = moveOf(id);
  const panel = (pose: Pose) => (
    <Figure pose={pose} behind={<Scene move={move} />}>
      <Gear move={move} pose={pose} equipment={equipment} />
    </Figure>
  );
  return (
    <figure className={styles.figure}>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 460 245"
        role="img"
        aria-label={`${name}: start and finish positions`}
        className={styles.svg}
      >
        <text x={110} y={17} textAnchor="middle" fill="var(--muted)" fontSize={13} fontFamily="sans-serif">
          1 · START
        </text>
        <text x={350} y={17} textAnchor="middle" fill="var(--muted)" fontSize={13} fontFamily="sans-serif">
          2 · FINISH
        </text>
        <g transform="translate(0 23)">{panel(move.a)}</g>
        <g transform="translate(240 23)">{panel(move.b)}</g>
        <path d="M222 115h16m-5-5 5 5-5 5" stroke="var(--muted)" fill="none" strokeWidth={2} />
      </svg>
      {showCue ? (
        <figcaption className={styles.caption}>
          <span>{move.view}</span>
          <span>{move.cue}</span>
        </figcaption>
      ) : null}
    </figure>
  );
}
