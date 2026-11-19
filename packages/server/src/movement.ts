import { BALL_RADIUS, MOVE_SPEED, WORLD_SIZE } from "@wowrs/shared";
import type { Ball } from "./ball";

const MIN_POS = BALL_RADIUS;
const MAX_POS = WORLD_SIZE - BALL_RADIUS;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * How far a ball at offset (ox, oy) from another ball can move along the unit
 * direction (dirX, dirY) before the two touch. Infinity if they never touch on
 * this path; 0 if they already touch and the move goes (partly) towards the other.
 */
export function distanceUntilContact(ox: number, oy: number, dirX: number, dirY: number): number {
  const touch = 2 * BALL_RADIUS;
  const towards = ox * dirX + oy * dirY; // < 0: moving towards the other ball
  const gap = ox * ox + oy * oy - touch * touch; // <= 0: touching or overlapping
  if (towards >= 0) return Infinity;
  if (gap <= 0) return 0;
  const discriminant = towards * towards - gap;
  if (discriminant < 0) return Infinity; // passes by without touching
  return Math.max(0, -towards - Math.sqrt(discriminant));
}

/**
 * Moves a ball for `dtMs` according to its input, within the world.
 * It cannot move through `obstacles`: it stops exactly where the first one is touched.
 */
export function move(ball: Ball, dtMs: number, obstacles: readonly Ball[]): void {
  const dx = (ball.input.right ? 1 : 0) - (ball.input.left ? 1 : 0);
  const dy = (ball.input.down ? 1 : 0) - (ball.input.up ? 1 : 0);
  if (dx === 0 && dy === 0) return;
  const length = Math.hypot(dx, dy); // diagonal is as fast as straight
  const dirX = dx / length;
  const dirY = dy / length;
  let step = (MOVE_SPEED * dtMs) / 1000;
  for (const other of obstacles) {
    step = Math.min(step, distanceUntilContact(ball.x - other.x, ball.y - other.y, dirX, dirY));
  }
  ball.x = clamp(ball.x + dirX * step, MIN_POS, MAX_POS);
  ball.y = clamp(ball.y + dirY * step, MIN_POS, MAX_POS);
}
