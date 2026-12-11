// Joint coordinates for one body position, drawn by Figure. The drawing box is 220 wide and
// 205 tall, with the floor at y = 201. Arms and legs list joints from the body outward.

export type Pt = [number, number];

export interface Pose {
  /** Head center. */
  h: Pt;
  /** Shoulder. */
  s: Pt;
  /** Pelvis. */
  p: Pt;
  /** Two arms. The first is the far side and is drawn lighter. */
  arms: Pt[][];
  /** Two legs. The first is the far side and is drawn lighter. */
  legs: Pt[][];
  spine?: 'round' | 'arch';
}
