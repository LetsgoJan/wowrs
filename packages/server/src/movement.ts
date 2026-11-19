import { BALL_RADIUS, MOVE_SPEED, TILE_SIZE, isBlocked, worldSize, type GameMap } from "@wowrs/shared";
import type { Ball } from "./ball";

/**
 * Movement with sliding. A ball first moves, then is pushed out of everything it
 * overlaps, along the contact normal. That makes every slanted collision slide:
 * against walls, against other balls and into corners. Moving straight into
 * something stops against it.
 */

/** Longest distance moved at once, so a ball cannot pass through a thin wall. */
const MAX_SUBSTEP = BALL_RADIUS / 2;
/** Push-out passes per substep, to settle collisions with several things at once. */
const RESOLVE_PASSES = 8;

/** Which tiles block this ball. */
export type TileBlocker = (tileX: number, tileY: number) => boolean;

export interface Surroundings {
  map: GameMap;
  /** Balls this ball cannot move through. */
  obstacles: readonly Ball[];
  blocksTile: TileBlocker;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Moves the ball by (dx, dy) as far as the surroundings allow, sliding along anything slanted. */
export function moveBy(ball: Ball, dx: number, dy: number, around: Surroundings): void {
  const length = Math.hypot(dx, dy);
  if (length === 0) return;
  const steps = Math.ceil(length / MAX_SUBSTEP);
  const size = worldSize(around.map);
  for (let i = 0; i < steps; i++) {
    ball.x += dx / steps;
    ball.y += dy / steps;
    for (let pass = 0; pass < RESOLVE_PASSES; pass++) {
      const pushedByBalls = pushOutOfBalls(ball, around.obstacles, dx, dy);
      const pushedByTiles = pushOutOfTiles(ball, around.blocksTile);
      ball.x = clamp(ball.x, BALL_RADIUS, size.width - BALL_RADIUS);
      ball.y = clamp(ball.y, BALL_RADIUS, size.height - BALL_RADIUS);
      if (!pushedByBalls && !pushedByTiles) break;
    }
  }
}

/** Pushes the ball out of overlapping balls. Returns whether it was pushed. */
function pushOutOfBalls(ball: Ball, obstacles: readonly Ball[], dx: number, dy: number): boolean {
  const touch = 2 * BALL_RADIUS;
  let pushed = false;
  for (const other of obstacles) {
    if (other === ball) continue;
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
function pushOutOfTiles(ball: Ball, blocksTile: TileBlocker): boolean {
  let best: { cx: number; cy: number; dist: number } | null = null;
  const x0 = Math.floor((ball.x - BALL_RADIUS) / TILE_SIZE);
  const x1 = Math.floor((ball.x + BALL_RADIUS) / TILE_SIZE);
  const y0 = Math.floor((ball.y - BALL_RADIUS) / TILE_SIZE);
  const y1 = Math.floor((ball.y + BALL_RADIUS) / TILE_SIZE);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (!blocksTile(tx, ty)) continue;
      // Closest point of the tile to the center of the ball.
      const cx = clamp(ball.x, tx * TILE_SIZE, (tx + 1) * TILE_SIZE);
      const cy = clamp(ball.y, ty * TILE_SIZE, (ty + 1) * TILE_SIZE);
      const dist = Math.hypot(ball.x - cx, ball.y - cy);
      // dist 0 (center inside the tile) cannot happen with small substeps.
      if (dist > 0 && dist < BALL_RADIUS && (!best || dist < best.dist)) best = { cx, cy, dist };
    }
  }
  if (!best) return false;
  ball.x = best.cx + ((ball.x - best.cx) / best.dist) * BALL_RADIUS;
  ball.y = best.cy + ((ball.y - best.cy) / best.dist) * BALL_RADIUS;
  return true;
}

/**
 * Moves a player for `dtMs` according to its input, at MOVE_SPEED times `speedFactor` (slows).
 * Players are blocked by NPCs and blocking terrain.
 */
export function movePlayer(ball: Ball, dtMs: number, npcs: readonly Ball[], map: GameMap, speedFactor = 1): void {
  const dx = (ball.input.right ? 1 : 0) - (ball.input.left ? 1 : 0);
  const dy = (ball.input.down ? 1 : 0) - (ball.input.up ? 1 : 0);
  if (dx === 0 && dy === 0) return;
  const step = (MOVE_SPEED * speedFactor * dtMs) / 1000 / Math.hypot(dx, dy); // diagonal is as fast as straight
  moveBy(ball, dx * step, dy * step, {
    map,
    obstacles: npcs,
    blocksTile: (tx, ty) => isBlocked(map, tx, ty),
  });
}
