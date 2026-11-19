import { BALL_RADIUS, MOVE_SPEED, distanceUntilTerrain, worldSize, type GameMap } from "@wowrs/shared";
import type { Ball } from "./ball";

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

/** How far the ball can move along (dirX, dirY) before touching one of the obstacles. */
function distanceUntilObstacle(ball: Ball, dirX: number, dirY: number, obstacles: readonly Ball[]): number {
  let distance = Infinity;
  for (const other of obstacles) {
    distance = Math.min(distance, distanceUntilContact(ball.x - other.x, ball.y - other.y, dirX, dirY));
  }
  return distance;
}

/**
 * Moves a ball for `dtMs` according to its input, within the world.
 * - It cannot move through `obstacles` (NPCs): it stops exactly where the first one
 *   is touched and does not slide around it.
 * - It cannot move through blocking terrain, but slides along it: the movement is
 *   done per axis, so the part along a wall still happens.
 */
export function move(ball: Ball, dtMs: number, obstacles: readonly Ball[], map: GameMap): void {
  const dx = (ball.input.right ? 1 : 0) - (ball.input.left ? 1 : 0);
  const dy = (ball.input.down ? 1 : 0) - (ball.input.up ? 1 : 0);
  if (dx === 0 && dy === 0) return;
  const length = Math.hypot(dx, dy); // diagonal is as fast as straight
  const dirX = dx / length;
  const dirY = dy / length;
  const step = Math.min((MOVE_SPEED * dtMs) / 1000, distanceUntilObstacle(ball, dirX, dirY, obstacles));
  moveAlongAxis(ball, Math.sign(dx), 0, Math.abs(dirX) * step, obstacles, map);
  moveAlongAxis(ball, 0, Math.sign(dy), Math.abs(dirY) * step, obstacles, map);
}

/** Moves at most `distance` along one axis, stopping against terrain, obstacles and the world edge. */
function moveAlongAxis(
  ball: Ball,
  dirX: number,
  dirY: number,
  distance: number,
  obstacles: readonly Ball[],
  map: GameMap,
): void {
  if (distance <= 0) return;
  let d = Math.min(distance, distanceUntilObstacle(ball, dirX, dirY, obstacles));
  d = distanceUntilTerrain(map, ball.x, ball.y, dirX, dirY, d);
  const size = worldSize(map);
  ball.x = clamp(ball.x + dirX * d, BALL_RADIUS, size.width - BALL_RADIUS);
  ball.y = clamp(ball.y + dirY * d, BALL_RADIUS, size.height - BALL_RADIUS);
}
