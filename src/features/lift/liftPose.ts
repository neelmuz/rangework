import type { Pose, Pt } from '../../ui/figure/types';

// How-to figures for lifts. Each lift maps to one movement pattern. A pattern has a start and
// an end position drawn on the same body rig as the stretch figures (see ui/figure/types.ts),
// plus fixed scenery (a bench, a bar) and an anchor for cable and band lines. Joint positions
// are solved from a few key points with a two-bone solver, so a pose lists where the hands,
// feet, shoulder and hip go, not every joint. Figures face right, the floor is at y = 196.

type Bend = 'f' | 'b' | 'u' | 'd';

const THIGH = 40;
const SHIN = 38;
const UPPER = 29;
const FORE = 27;

const round = (n: number) => Math.round(n * 10) / 10;

/** Two-bone solver. The middle joint bends toward front (f), back (b), up (u) or down (d). */
export function solveLimb(root: Pt, tip: Pt, l1: number, l2: number, bend: Bend): Pt[] {
  const dx = tip[0] - root[0];
  const dy = tip[1] - root[1];
  const d = Math.hypot(dx, dy) || 0.001;
  const reach = Math.min(l1 + l2 - 0.5, Math.max(Math.abs(l1 - l2) + 0.5, d));
  const ux = dx / d;
  const uy = dy / d;
  const end: Pt = [root[0] + ux * reach, root[1] + uy * reach];
  const a = (l1 * l1 - l2 * l2 + reach * reach) / (2 * reach);
  const h = Math.sqrt(Math.max(l1 * l1 - a * a, 0));
  const bx = root[0] + ux * a;
  const by = root[1] + uy * a;
  const m1: Pt = [bx - uy * h, by + ux * h];
  const m2: Pt = [bx + uy * h, by - ux * h];
  const score = (m: Pt) =>
    bend === 'f' ? m[0] : bend === 'b' ? -m[0] : bend === 'u' ? -m[1] : m[1];
  const mid = score(m1) >= score(m2) ? m1 : m2;
  return [root, [round(mid[0]), round(mid[1])], [round(end[0]), round(end[1])]];
}

interface Spec {
  s: Pt;
  p: Pt;
  /** Head center. Defaults to a point beyond the shoulder along the spine. */
  h?: Pt;
  /** Hand targets, far hand first. One point is used for both hands. */
  hands: Pt[] | 'head';
  /** Foot targets, far foot first. One point is used for both feet. */
  feet: Pt[];
  knee?: Bend | [Bend, Bend];
  elbow?: Bend;
  spine?: 'round' | 'arch';
}

function mk(spec: Spec): Pose {
  const { s, p } = spec;
  const dx = s[0] - p[0];
  const dy = s[1] - p[1];
  const len = Math.hypot(dx, dy) || 1;
  const h: Pt = spec.h ?? [round(s[0] + (dx / len) * 26), round(s[1] + (dy / len) * 26)];
  const handsIn: Pt[] =
    spec.hands === 'head' ? [[h[0] - 6, h[1] - 4], [h[0] - 2, h[1] - 6]] : spec.hands;
  const hands: Pt[] =
    handsIn.length === 1 ? [[handsIn[0]![0] - 6, handsIn[0]![1]], handsIn[0]!] : handsIn;
  const feet: Pt[] =
    spec.feet.length === 1 ? [[spec.feet[0]![0] - 8, spec.feet[0]![1]], spec.feet[0]!] : spec.feet;
  const knees: [Bend, Bend] = Array.isArray(spec.knee)
    ? spec.knee
    : [spec.knee ?? 'f', spec.knee ?? 'f'];
  const elbow = spec.elbow ?? 'd';
  return {
    h,
    s,
    p,
    arms: hands.map((t) => solveLimb(s, t, UPPER, FORE, elbow)),
    legs: feet.map((t, i) => solveLimb(p, t, THIGH, SHIN, knees[i] ?? 'f')),
    ...(spec.spine ? { spine: spec.spine } : {}),
  };
}

export type SceneItem =
  | { t: 'rect'; x: number; y: number; w: number; h: number }
  | { t: 'line'; a: Pt; b: Pt; w: number };

export interface Move {
  a: Pose;
  b: Pose;
  scene: SceneItem[];
  /** Where a cable or band is fixed. One point for each hand, or one for both. */
  anchor?: Pt[];
  /** Where a weight sits. */
  load: 'hands' | 'hips' | 'none';
  /** Short label under the figure. */
  view: string;
  cue: string;
}

const FLOOR = 194;
const STAND_S: Pt = [104, 66];
const STAND_P: Pt = [104, 120];
const STAND_FEET: Pt[] = [
  [98, FLOOR],
  [110, FLOOR],
];

const bench = (x1: number, x2: number, y: number): SceneItem[] => [
  { t: 'rect', x: x1, y, w: x2 - x1, h: 8 },
  { t: 'line', a: [x1 + 8, y + 8], b: [x1 + 8, 196], w: 5 },
  { t: 'line', a: [x2 - 8, y + 8], b: [x2 - 8, 196], w: 5 },
];

const standing = (hands: Pt[], elbow: Bend = 'd', extra: Partial<Spec> = {}) =>
  mk({ s: STAND_S, p: STAND_P, hands, feet: STAND_FEET, knee: 'f', elbow, ...extra });

// Lying on a flat bench, head to the left.
const onBench = (hands: Pt[], elbow: Bend) =>
  mk({
    s: [84, 140],
    p: [142, 142],
    hands,
    feet: [
      [166, FLOOR],
      [174, FLOOR],
    ],
    knee: 'u',
    elbow,
  });

const FEET_HINGE: Pt[] = [
  [92, FLOOR],
  [102, FLOOR],
];
const FEET_SEAT: Pt[] = [
  [140, 192],
  [148, 192],
];
const FEET_BENCH: Pt[] = [
  [166, FLOOR],
  [174, FLOOR],
];
const FEET_WIDE: Pt[] = [
  [94, FLOOR],
  [114, FLOOR],
];
const FEET_BRIDGE: Pt[] = [
  [172, FLOOR],
  [182, FLOOR],
];
const FEET_CRUNCH: Pt[] = [
  [158, FLOOR],
  [168, FLOOR],
];
const FEET_SQUAT: Pt[] = [
  [100, FLOOR],
  [112, FLOOR],
];

export const MOVES = {
  squat: {
    a: standing([[96, 70]], 'd'),
    b: mk({ s: [112, 100], p: [86, 152], hands: [[104, 104]], feet: FEET_SQUAT, knee: 'f', elbow: 'd' }),
    scene: [],
    load: 'hands',
    view: 'Side view',
    cue: 'Chest up, knees follow your toes, heels stay down.',
  },
  goblet: {
    a: standing([[114, 78]], 'd'),
    b: mk({ s: [108, 102], p: [88, 152], hands: [[122, 108]], feet: FEET_SQUAT, knee: 'f', elbow: 'd' }),
    scene: [],
    load: 'hands',
    view: 'Side view',
    cue: 'Hold the weight at your chest and sit between your knees.',
  },
  hinge: {
    a: standing([[110, 124]], 'd'),
    b: mk({ s: [129, 94], p: [78, 118], hands: [[131, 148]], feet: FEET_HINGE, knee: 'f', elbow: 'd' }),
    scene: [],
    load: 'hands',
    view: 'Side view',
    cue: 'Push your hips back with a flat back. The weight stays close.',
  },
  goodmorning: {
    a: standing([[96, 70]], 'd'),
    b: mk({ s: [129, 94], p: [78, 118], hands: [[121, 98]], feet: FEET_HINGE, knee: 'f', elbow: 'd' }),
    scene: [],
    load: 'hands',
    view: 'Side view',
    cue: 'Hinge at the hips with a flat back, then stand tall.',
  },
  swing: {
    a: mk({ s: [128, 96], p: [80, 118], hands: [[106, 136]], feet: FEET_HINGE, knee: 'f', elbow: 'd' }),
    b: standing([[158, 74]], 'f'),
    scene: [],
    load: 'hands',
    view: 'Side view',
    cue: 'Snap your hips forward. Your arms guide the weight.',
  },
  lunge: {
    a: standing([[106, 122]], 'd'),
    b: mk({
      s: [106, 98],
      p: [106, 150],
      hands: [[108, 150]],
      feet: [
        [58, 192],
        [150, FLOOR],
      ],
      knee: ['d', 'f'],
      elbow: 'd',
    }),
    scene: [],
    load: 'hands',
    view: 'Side view',
    cue: 'Torso tall, front knee over the ankle, back knee toward the floor.',
  },
  splitsquat: {
    a: mk({
      s: [106, 74],
      p: [106, 126],
      hands: [[108, 128]],
      feet: [
        [60, 166],
        [140, FLOOR],
      ],
      knee: ['d', 'f'],
      elbow: 'd',
    }),
    b: mk({
      s: [106, 98],
      p: [106, 152],
      hands: [[108, 152]],
      feet: [
        [60, 166],
        [142, FLOOR],
      ],
      knee: ['d', 'f'],
      elbow: 'd',
    }),
    scene: [{ t: 'rect', x: 30, y: 168, w: 44, h: 28 }],
    load: 'hands',
    view: 'Side view',
    cue: 'Rear foot on the bench. Lower straight down.',
  },
  stepup: {
    a: mk({
      s: [112, 72],
      p: [112, 126],
      hands: [[112, 124]],
      feet: [
        [92, FLOOR],
        [136, 164],
      ],
      knee: 'f',
      elbow: 'd',
    }),
    b: mk({
      s: [148, 48],
      p: [148, 102],
      hands: [[148, 100]],
      feet: [
        [166, 142],
        [148, 164],
      ],
      knee: 'f',
      elbow: 'd',
    }),
    scene: [{ t: 'rect', x: 118, y: 166, w: 70, h: 30 }],
    load: 'hands',
    view: 'Side view',
    cue: 'Push through the whole foot on the step. Do not hop off the back foot.',
  },
  bench: {
    a: onBench([[86, 84]], 'f'),
    b: onBench([[92, 118]], 'f'),
    scene: bench(40, 168, 154),
    load: 'hands',
    view: 'Side view',
    cue: 'Feet flat, shoulder blades back. Lower to your chest, then press.',
  },
  incline: {
    a: mk({ s: [112, 108], p: [150, 152], hands: [[112, 54]], feet: [[172, FLOOR], [180, FLOOR]], knee: 'u', elbow: 'f' }),
    b: mk({ s: [112, 108], p: [150, 152], hands: [[120, 92]], feet: [[172, FLOOR], [180, FLOOR]], knee: 'u', elbow: 'f' }),
    scene: [
      { t: 'line', a: [160, 166], b: [96, 100], w: 8 },
      { t: 'line', a: [150, 166], b: [150, 196], w: 5 },
    ],
    load: 'hands',
    view: 'Side view',
    cue: 'Set the bench to a low incline. Press up and slightly back.',
  },
  skull: {
    a: onBench([[86, 84]], 'f'),
    b: onBench([[64, 112]], 'u'),
    scene: bench(40, 168, 154),
    load: 'hands',
    view: 'Side view',
    cue: 'Elbows stay still. Bend only at the elbow, then straighten.',
  },
  pullover: {
    a: onBench([[86, 84]], 'f'),
    b: onBench([[40, 126]], 'u'),
    scene: bench(40, 168, 154),
    load: 'hands',
    view: 'Side view',
    cue: 'Arms nearly straight. Reach back, then pull over your chest.',
  },
  floorpress: {
    a: mk({ s: [84, 176], p: [142, 180], hands: [[86, 120]], feet: FEET_BENCH, knee: 'u', elbow: 'f' }),
    b: mk({ s: [84, 176], p: [142, 180], hands: [[96, 150]], feet: FEET_BENCH, knee: 'u', elbow: 'f' }),
    scene: [],
    load: 'hands',
    view: 'Side view',
    cue: 'Lower until your upper arms touch the floor, then press.',
  },
  pushup: {
    a: mk({ s: [150, 140], p: [96, 162], hands: [[150, FLOOR]], feet: [[26, 190]], knee: 'u', elbow: 'b' }),
    b: mk({ s: [148, 174], p: [98, 182], hands: [[150, FLOOR]], feet: [[26, 190]], knee: 'u', elbow: 'b' }),
    scene: [],
    load: 'none',
    view: 'Side view',
    cue: 'Body in a straight line. Lower your chest, then press the floor away.',
  },
  dip: {
    a: mk({ s: [112, 64], p: [108, 118], hands: [[116, 120]], feet: [[98, 172], [106, 174]], knee: 'b', elbow: 'b' }),
    b: mk({ s: [114, 92], p: [110, 146], hands: [[116, 120]], feet: [[100, 192], [108, 194]], knee: 'b', elbow: 'b' }),
    scene: [{ t: 'line', a: [88, 120], b: [142, 120], w: 6 }],
    load: 'none',
    view: 'Side view',
    cue: 'Shoulders down. Lower until your upper arms are about level.',
  },
  ohp: {
    a: standing([[112, 66]], 'd'),
    b: standing([[106, 12]], 'f'),
    scene: [],
    load: 'hands',
    view: 'Side view',
    cue: 'Ribs down, glutes tight. Press straight up and finish over your head.',
  },
  curl: {
    a: standing([[110, 122]], 'd'),
    b: standing([[124, 76]], 'd'),
    scene: [],
    load: 'hands',
    view: 'Side view',
    cue: 'Elbows stay at your sides. Curl up, then lower slowly.',
  },
  overheadtri: {
    a: standing([[106, 12]], 'f'),
    b: standing([[92, 54]], 'u'),
    scene: [],
    load: 'hands',
    view: 'Side view',
    cue: 'Elbows point forward and stay close to your ears.',
  },
  pushdown: {
    a: standing([[124, 88]], 'd'),
    b: standing([[112, 120]], 'd'),
    scene: [],
    anchor: [[132, 0]],
    load: 'none',
    view: 'Side view',
    cue: 'Elbows pinned to your sides. Press down until your arms are straight.',
  },
  kickback: {
    a: mk({ s: [134, 94], p: [84, 118], hands: [[112, 128]], feet: FEET_HINGE, knee: 'f', elbow: 'b' }),
    b: mk({ s: [134, 94], p: [84, 118], hands: [[84, 104]], feet: FEET_HINGE, knee: 'f', elbow: 'b' }),
    scene: [],
    load: 'hands',
    view: 'Side view',
    cue: 'Upper arm stays level with your back. Straighten at the elbow.',
  },
  lateral: {
    a: mk({ s: STAND_S, p: STAND_P, hands: [[90, 122], [118, 122]], feet: FEET_WIDE, knee: 'f', elbow: 'd' }),
    b: mk({ s: STAND_S, p: STAND_P, hands: [[48, 72], [160, 72]], feet: FEET_WIDE, knee: 'f', elbow: 'd' }),
    scene: [],
    load: 'hands',
    view: 'Front view',
    cue: 'Lead with your elbows. Raise to shoulder height, no higher.',
  },
  frontraise: {
    a: standing([[112, 122]], 'd'),
    b: standing([[160, 70]], 'f'),
    scene: [],
    load: 'hands',
    view: 'Side view',
    cue: 'Raise to shoulder height without leaning back.',
  },
  fly: {
    a: mk({ s: STAND_S, p: STAND_P, hands: [[52, 84], [156, 84]], feet: FEET_WIDE, knee: 'f', elbow: 'u' }),
    b: mk({ s: STAND_S, p: STAND_P, hands: [[98, 100], [110, 100]], feet: FEET_WIDE, knee: 'f', elbow: 'u' }),
    scene: [],
    anchor: [[10, 30], [198, 30]],
    load: 'hands',
    view: 'Front view',
    cue: 'Soft elbows. Bring your hands together in a wide arc.',
  },
  shrug: {
    a: mk({ s: STAND_S, p: STAND_P, hands: [[88, 124], [120, 124]], feet: FEET_WIDE, knee: 'f', elbow: 'd' }),
    b: mk({ s: [104, 58], p: STAND_P, h: [104, 32], hands: [[88, 116], [120, 116]], feet: FEET_WIDE, knee: 'f', elbow: 'd' }),
    scene: [],
    load: 'hands',
    view: 'Front view',
    cue: 'Lift your shoulders straight up, pause, and lower slowly.',
  },
  upright: {
    a: standing([[110, 124]], 'd'),
    b: standing([[112, 84]], 'u'),
    scene: [],
    load: 'hands',
    view: 'Side view',
    cue: 'Lead with your elbows. Stop at about chest height.',
  },
  row: {
    a: mk({ s: [134, 94], p: [84, 118], hands: [[134, 148]], feet: FEET_HINGE, knee: 'f', elbow: 'b' }),
    b: mk({ s: [134, 94], p: [84, 118], hands: [[112, 116]], feet: FEET_HINGE, knee: 'f', elbow: 'b' }),
    scene: [],
    load: 'hands',
    view: 'Side view',
    cue: 'Flat back. Pull your elbow toward your hip.',
  },
  rearfly: {
    a: mk({ s: [134, 94], p: [84, 118], hands: [[134, 148]], feet: FEET_HINGE, knee: 'f', elbow: 'u' }),
    b: mk({ s: [134, 94], p: [84, 118], hands: [[124, 106]], feet: FEET_HINGE, knee: 'f', elbow: 'u' }),
    scene: [],
    load: 'hands',
    view: 'Side view',
    cue: 'Soft elbows. Open your arms wide and squeeze between the shoulder blades.',
  },
  seatedrow: {
    a: mk({ s: [84, 104], p: [80, 160], hands: [[136, 112]], feet: FEET_SEAT, knee: 'u', elbow: 'f' }),
    b: mk({ s: [84, 104], p: [80, 160], hands: [[100, 124]], feet: FEET_SEAT, knee: 'u', elbow: 'b' }),
    scene: [
      { t: 'rect', x: 56, y: 162, w: 48, h: 8 },
      { t: 'line', a: [152, 170], b: [152, 196], w: 6 },
    ],
    anchor: [[204, 112]],
    load: 'none',
    view: 'Side view',
    cue: 'Sit tall. Pull your elbows back and squeeze your shoulder blades.',
  },
  pulldown: {
    a: mk({ s: [102, 106], p: [100, 162], hands: [[118, 52]], feet: FEET_SEAT, knee: 'u', elbow: 'f' }),
    b: mk({ s: [102, 106], p: [100, 162], hands: [[120, 100]], feet: FEET_SEAT, knee: 'u', elbow: 'd' }),
    scene: [
      { t: 'rect', x: 76, y: 164, w: 50, h: 8 },
      { t: 'rect', x: 124, y: 148, w: 22, h: 8 },
    ],
    anchor: [[116, 0]],
    load: 'none',
    view: 'Side view',
    cue: 'Lean back slightly. Pull your elbows down toward your ribs.',
  },
  pullup: {
    a: mk({ s: [116, 78], p: [112, 134], hands: [[118, 24]], feet: [[104, 186], [112, 188]], knee: 'b', elbow: 'f' }),
    b: mk({ s: [116, 46], p: [112, 102], hands: [[118, 24]], feet: [[104, 154], [112, 156]], knee: 'b', elbow: 'b' }),
    scene: [{ t: 'line', a: [78, 22], b: [158, 22], w: 6 }],
    load: 'none',
    view: 'Side view',
    cue: 'Start from a full hang. Pull your chest toward the bar.',
  },
  hangraise: {
    a: mk({ s: [116, 78], p: [112, 134], hands: [[118, 24]], feet: [[106, 192], [114, 194]], knee: 'b', elbow: 'f' }),
    b: mk({ s: [116, 78], p: [112, 134], hands: [[118, 24]], feet: [[148, 150], [154, 152]], knee: 'f', elbow: 'f' }),
    scene: [{ t: 'line', a: [78, 22], b: [158, 22], w: 6 }],
    load: 'none',
    view: 'Side view',
    cue: 'Do not swing. Curl your hips up and bring your knees toward your chest.',
  },
  straightarm: {
    a: standing([[142, 44]], 'f', { s: [108, 68] }),
    b: standing([[116, 124]], 'f', { s: [108, 68] }),
    scene: [],
    anchor: [[150, 0]],
    load: 'none',
    view: 'Side view',
    cue: 'Arms straight. Sweep the bar down to your thighs.',
  },
  facepull: {
    a: standing([[150, 74]], 'f'),
    b: standing([[116, 56]], 'u'),
    scene: [],
    anchor: [[210, 74]],
    load: 'none',
    view: 'Side view',
    cue: 'Pull toward your face with elbows high. Squeeze your upper back.',
  },
  legpress: {
    a: mk({ s: [40, 118], p: [78, 152], hands: [[84, 160]], feet: [[112, 122], [118, 124]], knee: 'u', elbow: 'd' }),
    b: mk({ s: [40, 118], p: [78, 152], hands: [[84, 160]], feet: [[136, 94], [142, 96]], knee: 'u', elbow: 'd' }),
    scene: [
      { t: 'line', a: [20, 176], b: [70, 128], w: 12 },
      { t: 'line', a: [148, 56], b: [170, 118], w: 8 },
    ],
    load: 'none',
    view: 'Side view',
    cue: 'Lower until your knees are bent about 90 degrees. Do not lock out.',
  },
  legext: {
    a: mk({ s: [84, 96], p: [90, 150], hands: [[100, 154]], feet: [[124, FLOOR], [130, FLOOR]], knee: 'f', elbow: 'd' }),
    b: mk({ s: [84, 96], p: [90, 150], hands: [[100, 154]], feet: [[166, 152], [172, 154]], knee: 'u', elbow: 'd' }),
    scene: [
      { t: 'rect', x: 62, y: 154, w: 52, h: 8 },
      { t: 'line', a: [70, 160], b: [70, 100], w: 10 },
    ],
    load: 'none',
    view: 'Side view',
    cue: 'Straighten your knee, pause, and lower slowly.',
  },
  legcurl: {
    a: mk({ s: [58, 146], p: [120, 148], hands: [[40, 160]], feet: [[198, 150]], knee: 'u', elbow: 'd' }),
    b: mk({ s: [58, 146], p: [120, 148], hands: [[40, 160]], feet: [[150, 112]], knee: 'f', elbow: 'd' }),
    scene: bench(36, 160, 158),
    load: 'none',
    view: 'Side view',
    cue: 'Curl your heels toward your glutes. Hips stay down.',
  },
  calf: {
    a: standing([[104, 124]], 'd'),
    b: mk({ s: [104, 52], p: [104, 106], hands: [[104, 110]], feet: STAND_FEET, knee: 'f', elbow: 'd' }),
    scene: [{ t: 'rect', x: 76, y: 186, w: 56, h: 10 }],
    load: 'hands',
    view: 'Side view',
    cue: 'Rise onto the balls of your feet, pause, and lower fully.',
  },
  bridge: {
    a: mk({ s: [76, 150], p: [132, 172], hands: [[110, 176]], feet: FEET_BRIDGE, knee: 'u', elbow: 'd' }),
    b: mk({ s: [76, 150], p: [132, 132], hands: [[110, 176]], feet: FEET_BRIDGE, knee: 'u', elbow: 'd' }),
    scene: [],
    load: 'hips',
    view: 'Side view',
    cue: 'Drive through your heels. Squeeze your glutes at the top.',
  },
  thrust: {
    a: mk({ s: [76, 146], p: [132, 170], hands: [[110, 176]], feet: FEET_BRIDGE, knee: 'u', elbow: 'd' }),
    b: mk({ s: [76, 146], p: [132, 130], hands: [[110, 176]], feet: FEET_BRIDGE, knee: 'u', elbow: 'd' }),
    scene: [
      { t: 'rect', x: 34, y: 150, w: 50, h: 8 },
      { t: 'line', a: [44, 158], b: [44, 196], w: 5 },
    ],
    load: 'hips',
    view: 'Side view',
    cue: 'Upper back on the bench. Lift your hips until your body is level.',
  },
  plank: {
    a: mk({ s: [142, 152], p: [92, 166], hands: [[174, 190]], feet: [[18, 192]], knee: 'u', elbow: 'd' }),
    b: mk({ s: [142, 152], p: [92, 160], hands: [[174, 190]], feet: [[18, 192]], knee: 'u', elbow: 'd' }),
    scene: [],
    load: 'none',
    view: 'Side view',
    cue: 'One straight line from head to heels. Brace your stomach.',
  },
  crunch: {
    a: mk({ s: [68, 180], p: [126, 182], hands: 'head', feet: FEET_CRUNCH, knee: 'u', elbow: 'u' }),
    b: mk({ s: [88, 156], p: [126, 182], hands: 'head', feet: FEET_CRUNCH, knee: 'u', elbow: 'u' }),
    scene: [],
    load: 'none',
    view: 'Side view',
    cue: 'Curl your ribs toward your hips. Do not pull on your neck.',
  },
  legraise: {
    a: mk({ s: [68, 180], p: [122, 182], hands: [[96, 188]], feet: [[198, 184]], knee: 'u', elbow: 'u' }),
    b: mk({ s: [68, 180], p: [122, 182], hands: [[96, 188]], feet: [[126, 108]], knee: 'u', elbow: 'u' }),
    scene: [],
    load: 'none',
    view: 'Side view',
    cue: 'Keep your lower back flat. Lift your legs, then lower slowly.',
  },
  chop: {
    a: mk({ s: STAND_S, p: STAND_P, hands: [[138, 42]], feet: [[84, FLOOR], [122, FLOOR]], knee: 'f', elbow: 'f' }),
    b: mk({ s: [100, 74], p: STAND_P, hands: [[76, 138]], feet: [[84, FLOOR], [122, FLOOR]], knee: 'f', elbow: 'f' }),
    scene: [],
    anchor: [[184, 0]],
    load: 'none',
    view: 'Side view',
    cue: 'Turn from your hips and ribs. Arms stay long.',
  },
  pallof: {
    a: standing([[120, 78]], 'd', { feet: [[90, FLOOR], [118, FLOOR]] }),
    b: standing([[160, 78]], 'f', { feet: [[90, FLOOR], [118, FLOOR]] }),
    scene: [],
    anchor: [[210, 78]],
    load: 'none',
    view: 'Side view',
    cue: 'Press straight out and resist the pull to rotate.',
  },
  sidebend: {
    a: standing([[88, 120]], 'd'),
    b: mk({ s: [90, 68], p: STAND_P, hands: [[80, 130]], feet: STAND_FEET, knee: 'f', elbow: 'd' }),
    scene: [],
    load: 'hands',
    view: 'Front view',
    cue: 'Bend straight sideways. Do not lean forward or back.',
  },
  carry: {
    a: mk({ s: STAND_S, p: STAND_P, hands: [[100, 124], [110, 124]], feet: [[84, FLOOR], [124, FLOOR]], knee: 'f', elbow: 'd' }),
    b: mk({ s: STAND_S, p: STAND_P, hands: [[100, 124], [110, 124]], feet: [[124, FLOOR], [84, FLOOR]], knee: 'f', elbow: 'd' }),
    scene: [],
    load: 'hands',
    view: 'Side view',
    cue: 'Stand tall, shoulders back. Walk with short, steady steps.',
  },
  wristcurl: {
    a: mk({ s: [126, 102], p: [100, 150], hands: [[162, 148]], feet: [[138, FLOOR], [146, FLOOR]], knee: 'f', elbow: 'd' }),
    b: mk({ s: [126, 102], p: [100, 150], hands: [[162, 130]], feet: [[138, FLOOR], [146, FLOOR]], knee: 'f', elbow: 'd' }),
    scene: [
      { t: 'rect', x: 72, y: 152, w: 56, h: 8 },
      { t: 'line', a: [80, 160], b: [80, 196], w: 5 },
    ],
    load: 'hands',
    view: 'Side view',
    cue: 'Forearm rests on your thigh. Move only your wrist.',
  },
  lateralwalk: {
    a: mk({ s: STAND_S, p: [104, 126], hands: [[96, 120], [112, 120]], feet: FEET_WIDE, knee: 'f', elbow: 'd' }),
    b: mk({ s: STAND_S, p: [104, 132], hands: [[96, 120], [112, 120]], feet: [[74, FLOOR], [134, FLOOR]], knee: 'f', elbow: 'd' }),
    scene: [],
    load: 'none',
    view: 'Front view',
    cue: 'Stay low with your toes forward. Step wide and keep tension.',
  },
  sidelying: {
    a: mk({ s: [68, 180], p: [126, 182], hands: [[54, 166]], feet: [[198, 188], [198, 176]], knee: 'u', elbow: 'u' }),
    b: mk({ s: [68, 180], p: [126, 182], hands: [[54, 166]], feet: [[198, 188], [190, 126]], knee: 'u', elbow: 'u' }),
    scene: [],
    load: 'none',
    view: 'Side view',
    cue: 'Hips stacked. Lift the top leg without rolling back.',
  },
  quadruped: {
    a: mk({ s: [144, 140], p: [88, 140], hands: [[146, FLOOR]], feet: [[48, 192]], knee: 'f', elbow: 'f' }),
    b: mk({ s: [144, 140], p: [88, 140], hands: [[192, 128], [146, FLOOR]], feet: [[28, 130], [48, 192]], knee: 'f', elbow: 'f' }),
    scene: [],
    load: 'none',
    view: 'Side view',
    cue: 'Keep your back flat. Reach long and do not twist.',
  },
  superman: {
    a: mk({ s: [62, 176], p: [124, 180], hands: [[26, 182]], feet: [[198, 186]], knee: 'u', elbow: 'b' }),
    b: mk({ s: [66, 156], p: [124, 178], hands: [[26, 152]], feet: [[198, 160]], knee: 'u', elbow: 'b' }),
    scene: [],
    load: 'none',
    view: 'Side view',
    cue: 'Lift your arms, chest and legs together. Look at the floor.',
  },
} satisfies Record<string, Move>;

export type MoveId = keyof typeof MOVES;
export const MOVE_IDS = Object.keys(MOVES) as MoveId[];

export function moveOf(id: MoveId): Move {
  return MOVES[id];
}

interface Liftlike {
  id: string;
  /** Custom lifts have a random id suffix, so their name is matched instead. */
  name?: string;
  custom?: boolean;
  primaryMuscles: readonly string[];
}

// First match wins. Rules test the lift id.
const RULES: [RegExp, MoveId][] = [
  [/wrist|pronation/, 'wristcurl'],
  [/pull_?up|chin_up/, 'pullup'],
  [/hanging|captains/, 'hangraise'],
  [/farmer|suitcase|carry/, 'carry'],
  [/side_bend/, 'sidebend'],
  [/pallof/, 'pallof'],
  [/woodchop|landmine_rotation|russian|cable_side/, 'chop'],
  [/swing/, 'swing'],
  [/good_morning/, 'goodmorning'],
  [/step_up/, 'stepup'],
  [/bulgarian|split_squat|rear_foot/, 'splitsquat'],
  [/lateral_lunge|cossack|lateral_walk|hip_abduction|hip_adduction|band_adduction|cable_adduction|sumo_goblet/, 'lateralwalk'],
  [/side_lying|copenhagen|side_plank/, 'sidelying'],
  [/fire_hydrant|bird_dog|glute_kickback/, 'quadruped'],
  [/dead_bug/, 'legraise'],
  [/lunge/, 'lunge'],
  [/goblet|sissy|cyclist/, 'goblet'],
  [/leg_press|hack_squat|calf_press|wide_leg/, 'legpress'],
  [/calf|tibialis/, 'calf'],
  [/squat/, 'squat'],
  [/leg_extension|spanish/, 'legext'],
  [/leg_curl|hamstring_curl|nordic|glute_ham|slider/, 'legcurl'],
  [/hip_thrust|barbell_glute/, 'thrust'],
  [/bridge|frog_pump/, 'bridge'],
  [/deadlift|rdl|romanian|pull_through|hinge|reverse_hyper|stiff_leg/, 'hinge'],
  [/superman|swimmer|back_extension|prone_/, 'superman'],
  [/plank|rollout|shoulder_tap/, 'plank'],
  [/leg_raise|v_up|reverse_crunch|heel_tap/, 'legraise'],
  [/crunch|bicycle/, 'crunch'],
  [/pike|pushup|push_up/, 'pushup'],
  [/dip/, 'dip'],
  [/skull|tate/, 'skull'],
  [/pullover/, 'pullover'],
  [/floor_press/, 'floorpress'],
  [/rear_delt|reverse_fly|reverse_crossover|reverse_pec/, 'rearfly'],
  [/incline.*press|machine_incline/, 'incline'],
  [/cable_fly|band_fly|pec_deck/, 'fly'],
  [/_fly|squeeze_press|chest_press|bench|decline/, 'bench'],
  [/arnold|overhead_press|shoulder_press|ohp|landmine_press|kb_press|y_raise/, 'ohp'],
  [/overhead_(triceps|extension)/, 'overheadtri'],
  [/pushdown/, 'pushdown'],
  [/kickback/, 'kickback'],
  [/upright|high_pull/, 'upright'],
  [/shrug/, 'shrug'],
  [/front_raise/, 'frontraise'],
  [/lateral_raise/, 'lateral'],
  [/face_pull|pull_apart/, 'facepull'],
  [/straight_arm/, 'straightarm'],
  [/pulldown/, 'pulldown'],
  [/seated_cable_row|single_arm_cable_row|machine_high_row|band_row|row_lat|row_upper/, 'seatedrow'],
  [/row/, 'row'],
  [/curl/, 'curl'],
];

// When no rule matches, the main muscle decides.
const BY_MUSCLE: Record<string, MoveId> = {
  chest: 'bench',
  front_delts: 'ohp',
  side_delts: 'lateral',
  rear_delts: 'rearfly',
  triceps: 'pushdown',
  upper_traps: 'shrug',
  quads: 'squat',
  hamstrings: 'hinge',
  glutes: 'bridge',
  glute_med: 'lateralwalk',
  adductors: 'lateralwalk',
  calves: 'calf',
  tibialis: 'calf',
  lats: 'pulldown',
  upper_back: 'row',
  biceps: 'curl',
  brachialis: 'curl',
  forearm_flexors: 'wristcurl',
  forearm_extensors: 'wristcurl',
  abs: 'crunch',
  obliques: 'chop',
  back_extensors: 'superman',
};

/** The movement pattern that draws a lift. Every lift gets one. */
export function moveIdFor(e: Liftlike): MoveId {
  const key =
    e.custom && e.name ? e.name.toLowerCase().replace(/[^a-z0-9]+/g, '_') : e.id;
  for (const [re, id] of RULES) if (re.test(key)) return id;
  return BY_MUSCLE[e.primaryMuscles[0] ?? ''] ?? 'squat';
}
