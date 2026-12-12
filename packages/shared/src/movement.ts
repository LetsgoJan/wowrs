import { MOVE_SPEED, TILE_SIZE } from "./constants";
import { isBlocked, worldSize, type GameMap } from "./map";
import type { MoveInput } from "./protocol";

/**
 * Movement with sliding. A ball first moves, then is pushed out of everything it
 * overlaps, along the contact normal. That makes every slanted collision slide:
 * against walls, against other balls and into corners. Moving straight into
 * something stops against it.
 */

/** Push-out passes per substep, to settle collisions with several things at once. */
const RESOLVE_PASSES = 8;

/** Something round a ball cannot move through: another ball, or an altar. */
export interface Circle {
  x: number;
  y: number;
  radius: number;
}

/** A ball that moves by its input (a player). The server and the client (prediction) both move players. */
export interface Mover extends Circle {
  input: MoveInput;
}

/** Which tiles block this ball. */
export type TileBlocker = (tileX: number, tileY: number) => boolean;

export interface Surroundings {
  map: GameMap;
  /** Balls and altars this ball cannot move through. */
  obstacles: readonly Circle[];
  blocksTile: TileBlocker;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Moves the ball by (dx, dy) as far as the surroundings allow, sliding along anything slanted. */
export function moveBy(ball: Circle, dx: number, dy: number, around: Surroundings): void {
  const length = Math.hypot(dx, dy);
  if (length === 0) return;
  // Move at most half the radius at once, so a ball cannot pass through a thin wall.
  const steps = Math.ceil(length / (ball.radius / 2));
  const size = worldSize(around.map);
  for (let i = 0; i < steps; i++) {
    ball.x += dx / steps;
    ball.y += dy / steps;
    for (let pass = 0; pass < RESOLVE_PASSES; pass++) {
      const pushedByBalls = pushOutOfBalls(ball, around.obstacles, dx, dy);
      const pushedByTiles = pushOutOfTiles(ball, around.blocksTile);
      ball.x = clamp(ball.x, ball.radius, size.width - ball.radius);
      ball.y = clamp(ball.y, ball.radius, size.height - ball.radius);
      if (!pushedByBalls && !pushedByTiles) break;
    }
  }
}

/** Pushes the ball out of overlapping balls. Returns whether it was pushed. */
function pushOutOfBalls(ball: Circle, obstacles: readonly Circle[], dx: number, dy: number): boolean {
  let pushed = false;
  for (const other of obstacles) {
    if (other === ball) continue;
    const touch = ball.radius + other.radius;
    let nx = ball.x - other.x;
    let ny = ball.y - other.y;
    let dist = Math.hypot(nx, ny);
    if (dist >= touch) continue;
    if (dist === 0) {
      // Exactly on top of each other: push back against the movement.
      nx = -dx;
      ny = -dy;
      dist = Math.hypot(nx, ny);
    }
    ball.x = other.x + (nx / dist) * touch;
    ball.y = other.y + (ny / dist) * touch;
    pushed = true;
  }
  return pushed;
}

/**
 * Pushes the ball out of the blocking tile it overlaps most. Only one tile per call:
 * the deepest one is the face the ball ran into, so the corners of neighbouring wall
 * tiles do not push it sideways. Returns whether it was pushed.
 */
function pushOutOfTiles(ball: Circle, blocksTile: TileBlocker): boolean {
  let best: { cx: number; cy: number; dist: number } | null = null;
  const x0 = Math.floor((ball.x - ball.radius) / TILE_SIZE);
  const x1 = Math.floor((ball.x + ball.radius) / TILE_SIZE);
  const y0 = Math.floor((ball.y - ball.radius) / TILE_SIZE);
  const y1 = Math.floor((ball.y + ball.radius) / TILE_SIZE);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (!blocksTile(tx, ty)) continue;
      // Closest point of the tile to the center of the ball.
      const cx = clamp(ball.x, tx * TILE_SIZE, (tx + 1) * TILE_SIZE);
      const cy = clamp(ball.y, ty * TILE_SIZE, (ty + 1) * TILE_SIZE);
      const dist = Math.hypot(ball.x - cx, ball.y - cy);
      // dist 0 (center inside the tile) cannot happen with small substeps.
      if (dist > 0 && dist < ball.radius && (!best || dist < best.dist)) best = { cx, cy, dist };
    }
  }
  if (!best) return false;
  ball.x = best.cx + ((ball.x - best.cx) / best.dist) * ball.radius;
  ball.y = best.cy + ((ball.y - best.cy) / best.dist) * ball.radius;
  return true;
}

/**
 * Moves a player for `dtMs` according to its input, at MOVE_SPEED times `speedFactor` (slows).
 * Players are blocked by `obstacles` (NPCs and altars) and blocking terrain.
 */
export function movePlayer(ball: Mover, dtMs: number, obstacles: readonly Circle[], map: GameMap, speedFactor = 1): void {
  const dx = (ball.input.right ? 1 : 0) - (ball.input.left ? 1 : 0);
  const dy = (ball.input.down ? 1 : 0) - (ball.input.up ? 1 : 0);
  if (dx === 0 && dy === 0) return;
  const step = (MOVE_SPEED * speedFactor * dtMs) / 1000 / Math.hypot(dx, dy); // diagonal is as fast as straight
  moveBy(ball, dx * step, dy * step, {
    map,
    obstacles,
    blocksTile: (tx, ty) => isBlocked(map, tx, ty),
  });
}
