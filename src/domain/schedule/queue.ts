// Rotation queues (SPEC 4). The next item comes from what was actually done, so a missed day
// never skips an item, and picking a different item at the start of a session simply moves the
// queue on from there.

/** The lift rotation. */
export const LIFT_QUEUE = ['push', 'legs', 'pull'] as const;
export type LiftFocus = (typeof LIFT_QUEUE)[number];

const REGION_COUNT = 7;
/** A cycle never grows past this: 7 regions plus at most 2 doubled goal regions. */
export const MAX_CYCLE = 9;

/**
 * The stretch rotation: the 7 regions in order, with each goal region doubled. At most
 * `MAX_CYCLE - 7` goals are doubled, taken in the order given. The copy goes three places
 * later in the cycle and never lands next to its twin.
 */
export function buildStretchQueue(goalRegions: readonly number[]): number[] {
  const queue = Array.from({ length: REGION_COUNT }, (_, i) => i);
  const goals = [
    ...new Set(
      goalRegions.filter((g) => Number.isInteger(g) && g >= 0 && g < REGION_COUNT),
    ),
  ].slice(0, MAX_CYCLE - REGION_COUNT);

  for (const goal of goals) {
    const len = queue.length;
    const at = queue.indexOf(goal);
    let insertAt = ((at + 3) % len) + 1;
    const clash = (i: number) =>
      queue[(i - 1 + len) % len] === goal || queue[i % len] === goal;
    for (let guard = 0; guard < len && clash(insertAt); guard++)
      insertAt = (insertAt % len) + 1;
    queue.splice(insertAt, 0, goal);
  }
  return queue;
}

/**
 * The next item in a rotation. `done` is what was done, oldest first. Each done item moves the
 * position to its next place in the queue (an item that appears twice is found in turn), so the
 * result continues from the last thing done, whatever order the user chose. With nothing done
 * it is the first item. Items that are not in the queue are ignored.
 */
export function nextInQueue<T>(queue: readonly T[], done: readonly T[]): T {
  return queue[nextIndex(queue, done)];
}

/** The queue position that `nextInQueue` points at. It matters when an item appears twice. */
function nextIndex<T>(queue: readonly T[], done: readonly T[]): number {
  if (queue.length === 0) throw new RangeError('The queue is empty');
  let position = -1;
  for (const item of done) {
    for (let step = 1; step <= queue.length; step++) {
      const index = (((position + step) % queue.length) + queue.length) % queue.length;
      if (queue[index] === item) {
        position = index;
        break;
      }
    }
  }
  return (position + 1) % queue.length;
}

/**
 * The next item in a rotation that is not in `covered`. It starts where `nextInQueue` points and
 * moves on through the queue to the first item that is not covered. When every item is covered
 * it gives the plain next item. Used for stretch-only days, so regions that a paired cool-down
 * already worked this week come later. The position still follows `done` only, so a skipped
 * item is not marked done and comes up again when the rotation reaches it.
 */
export function nextUncovered<T>(
  queue: readonly T[],
  done: readonly T[],
  covered: ReadonlySet<T>,
): T {
  const start = nextIndex(queue, done);
  for (let step = 0; step < queue.length; step++) {
    const item = queue[(start + step) % queue.length];
    if (!covered.has(item)) return item;
  }
  return queue[start];
}

/** The next `count` items, as the rotation would hand them out. */
export function upcoming<T>(queue: readonly T[], done: readonly T[], count: number): T[] {
  const out: T[] = [];
  const history = [...done];
  for (let i = 0; i < count; i++) {
    const next = nextInQueue(queue, history);
    out.push(next);
    history.push(next);
  }
  return out;
}
