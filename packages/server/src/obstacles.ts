import type { Circle } from "@prymoris/shared";

/** Balls further away than this, beyond what a ball can move now, cannot be in its way, also not after sliding along others. */
const NEAR_MARGIN = 100;

/** The obstacles that can be in the way of a ball that moves at most `reach`: checking collisions with all of them is slow. */
export function obstaclesNear(ball: Circle, reach: number, obstacles: readonly Circle[]): Circle[] {
  // A square instead of a circle: Math.hypot is slow, and this runs for hundreds of balls per moving ball.
  const range = ball.radius + reach + NEAR_MARGIN;
  return obstacles.filter((o) => Math.abs(o.x - ball.x) <= range + o.radius && Math.abs(o.y - ball.y) <= range + o.radius);
}
