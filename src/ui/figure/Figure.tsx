import type { ReactNode } from 'react';
import type { Pose, Pt } from './types';

// Draws one body position as a flat, one-color figure. Limbs taper from the body outward, the
// far side is lighter, and the colors come from the theme tokens, so a figure follows the
// color preset and the light or dark theme. Gear (a bar, a bench) goes in as children and is
// drawn on top in the same coordinates.

const NEAR = 'var(--green)';
/** A thin edge in the page tone, so a limb in front of the body stays visible. */
const OUTLINE = 'var(--fill-soft)';
const FAR = 'color-mix(in srgb, var(--green) 80%, var(--card))';

/** A tapered segment from a to b with round ends. */
function Segment({ a, b, wa, wb }: { a: Pt; b: Pt; wa: number; wb: number }) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const d = `M${a[0] + (nx * wa) / 2} ${a[1] + (ny * wa) / 2}L${b[0] + (nx * wb) / 2} ${b[1] + (ny * wb) / 2}L${b[0] - (nx * wb) / 2} ${b[1] - (ny * wb) / 2}L${a[0] - (nx * wa) / 2} ${a[1] - (ny * wa) / 2}Z`;
  return (
    <>
      <path d={d} />
      <circle cx={a[0]} cy={a[1]} r={wa / 2} />
      <circle cx={b[0]} cy={b[1]} r={wb / 2} />
    </>
  );
}

/** Widths along a limb, from the body outward. Extra joints keep the last width. */
function Limb({
  pts,
  widths,
  color,
  hand,
}: {
  pts: Pt[];
  widths: number[];
  color: string;
  hand?: boolean;
}) {
  const parts = (
    <>
      {pts.slice(0, -1).map((p, i) => (
        <Segment
          key={i}
          a={p}
          b={pts[i + 1]!}
          wa={widths[i] ?? widths[widths.length - 1]!}
          wb={widths[i + 1] ?? widths[widths.length - 1]!}
        />
      ))}
      {hand ? <circle cx={pts[pts.length - 1]![0]} cy={pts[pts.length - 1]![1]} r={5.2} /> : null}
    </>
  );
  // The edge goes underneath first, so only the outside of the limb gets a line.
  return (
    <g data-limb="">
      <g fill={OUTLINE} stroke={OUTLINE} strokeWidth={3.2} strokeLinejoin="round">
        {parts}
      </g>
      <g fill={color}>{parts}</g>
    </g>
  );
}

const LEG = [17, 13, 9];
const ARM = [11, 8.5, 7, 6];

export function Figure({
  pose: q,
  behind,
  children,
}: {
  pose: Pose;
  /** Scenery drawn under the body. */
  behind?: ReactNode;
  children?: ReactNode;
}) {
  const foot = (leg: Pt[], color: string) => {
    const f = leg[leg.length - 1]!;
    const k = leg[leg.length - 2] ?? f;
    // The toe points the way the lower leg leans, or forward when the leg is upright.
    const dir = f[0] === k[0] ? 1 : Math.sign(f[0] - k[0]);
    return <ellipse cx={f[0] + 5 * dir} cy={f[1] + 2} rx={9} ry={4.2} fill={color} />;
  };
  const [hx, hy] = q.h;

  return (
    <>
      <ellipse cx={110} cy={202} rx={74} ry={4} fill="var(--line)" />
      {behind}
      {q.legs.map((leg, i) => {
        const color = i === 0 ? FAR : NEAR;
        return (
          <g key={`leg${i}`}>
            <Limb pts={leg} widths={LEG} color={color} />
            {foot(leg, color)}
          </g>
        );
      })}
      {q.arms.map((arm, i) => {
        if (i !== 0) return null;
        const color = i === 0 ? FAR : NEAR;
        return (
          <g key={`arm${i}`}>
            <Limb pts={arm} widths={ARM} color={color} hand />
          </g>
        );
      })}
      {q.spine ? (
        <path
          data-spine=""
          d={`M${q.s[0]} ${q.s[1]}Q110 ${q.spine === 'round' ? 78 : 140} ${q.p[0]} ${q.p[1]}`}
          fill="none"
          stroke={NEAR}
          strokeWidth={26}
          strokeLinecap="round"
        />
      ) : (
        <Limb pts={[q.s, q.p]} widths={[29, 24]} color={NEAR} />
      )}
      <Limb pts={[q.s, q.h]} widths={[10, 10]} color={NEAR} />
      <circle cx={hx} cy={hy} r={12.5} fill={NEAR} />
      {q.arms.map((arm, i) => {
        if (i !== 1) return null;
        const color = NEAR;
        return (
          <g key={`arm${i}`}>
            <Limb pts={arm} widths={ARM} color={color} hand />
          </g>
        );
      })}
      {children}
    </>
  );
}
