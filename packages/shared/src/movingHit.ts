/** A ball that moved further than this in one tick did not walk: it was put somewhere else, and nothing on the way hits it. */
export const MAX_TICK_MOVE = 60;

/** A place in the world. */
interface Point {
  x: number;
  y: number;
}

/**
 * When does something round that flies in a straight line first touch a ball that moves too? Returns that time, or null.
 *
 * It is at `at` at time `start`, with velocity (vx, vy) in units per second, and flies until `end`. In the tick from `from`
 * to `to` the ball goes in a straight line from `was` to `now`, as clients draw it: so what touches it on the screen hits
 * it. Without `was`, or when it was put somewhere else, it stands still at `now`. They touch when their middles are
 * `reach` apart.
 */
export function movingHitTime(
  at: Point,
  vx: number,
  vy: number,
  start: number,
  end: number,
  now: Point,
  was: Point | undefined,
  from: number,
  to: number,
  reach: number,
): number | null {
  if (end < start) return null;
  const walked = was !== undefined && to > from && Math.hypot(now.x - was.x, now.y - was.y) <= MAX_TICK_MOVE;
  // Per ms: the velocity of the ball, and that of what flies as the ball sees it.
  const ballVx = walked ? (now.x - was.x) / (to - from) : 0;
  const ballVy = walked ? (now.y - was.y) / (to - from) : 0;
  const dx = vx / 1000 - ballVx;
  const dy = vy / 1000 - ballVy;
  const fx = at.x - (now.x - ballVx * (to - start));
  const fy = at.y - (now.y - ballVy * (to - start));
  // Solve |f + d * t| = reach for the first t >= 0.
  const c = fx * fx + fy * fy - reach * reach;
  if (c <= 0) return start; // already touching at the start
  const a = dx * dx + dy * dy;
  const b = fx * dx + fy * dy;
  const disc = b * b - a * c;
  if (b >= 0 || disc < 0) return null; // not coming closer, or passing beside it
  const time = start + (-b - Math.sqrt(disc)) / a;
  return time <= end ? time : null;
}
