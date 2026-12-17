import { ACCELERATION_MS, MOVE_SPEED, MOVE_STEP_MS, TILE_SIZE } from "./constants";
import { BLOCKING_TERRAINS, mapBounds, type Bounds, type GameMap } from "./map";
import { blockingShapes, closestOnPolygon, type TerrainBlocker } from "./terrainShape";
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

/**
 * A ball that moves with a velocity (a player), in units per second. The server and the client
 * (prediction) both move players, one step (MOVE_STEP_MS) at a time.
 */
export interface Mover extends Circle {
  vx: number;
  vy: number;
}

export interface Surroundings {
  map: GameMap;
  /** Balls and altars this ball cannot move through. */
  obstacles: readonly Circle[];
  /** The terrain this ball cannot move through, in the shape it is drawn (see terrainShape.ts). */
  blocks: TerrainBlocker;
}

/** Players cannot move through blocking terrain. */
export const blockedForPlayers: TerrainBlocker = (terrain) => BLOCKING_TERRAINS.has(terrain);

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Puts a ball that sticks out of the bounds back against their edge. */
export function keepInside(ball: Circle, { left, top, right, bottom }: Bounds): void {
  ball.x = clamp(ball.x, left + ball.radius, right - ball.radius);
  ball.y = clamp(ball.y, top + ball.radius, bottom - ball.radius);
}

/** Moves the ball by (dx, dy) as far as the surroundings allow, sliding along anything slanted. */
export function moveBy(ball: Circle, dx: number, dy: number, around: Surroundings): void {
  const length = Math.hypot(dx, dy);
  if (length === 0) return;
  // Move at most half the radius at once, so a ball cannot pass through a thin wall.
  const steps = Math.ceil(length / (ball.radius / 2));
  const bounds = mapBounds(around.map);
  for (let i = 0; i < steps; i++) {
    ball.x += dx / steps;
    ball.y += dy / steps;
    for (let pass = 0; pass < RESOLVE_PASSES; pass++) {
      const pushedByBalls = pushOutOfBalls(ball, around.obstacles, dx, dy);
      const pushedByTiles = pushOutOfTerrain(ball, around.map, around.blocks);
      keepInside(ball, bounds);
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
 * Pushes the ball out of the blocking terrain it overlaps most, in the shape the terrain is
 * drawn: tiles with their cut corners, and cut corners of blocking terrain (see terrainShape.ts).
 * Only one part per call: the deepest one is the face the ball ran into, so the corners where
 * parts meet do not push it sideways. Returns whether it was pushed.
 */
function pushOutOfTerrain(ball: Circle, map: GameMap, blocks: TerrainBlocker): boolean {
  let best: { cx: number; cy: number; dist: number } | null = null;
  const x0 = Math.floor((ball.x - ball.radius) / TILE_SIZE);
  const x1 = Math.floor((ball.x + ball.radius) / TILE_SIZE);
  const y0 = Math.floor((ball.y - ball.radius) / TILE_SIZE);
  const y1 = Math.floor((ball.y + ball.radius) / TILE_SIZE);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      for (const shape of blockingShapes(map, tx, ty, blocks)) {
        // Closest point of the part to the center of the ball.
        const { x: cx, y: cy, inside } = closestOnPolygon(shape, ball.x, ball.y);
        const dist = Math.hypot(ball.x - cx, ball.y - cy);
        // The center inside a part cannot happen with small substeps.
        if (!inside && dist > 0 && dist < ball.radius && (!best || dist < best.dist)) best = { cx, cy, dist };
      }
    }
  }
  if (!best) return false;
  ball.x = best.cx + ((ball.x - best.cx) / best.dist) * ball.radius;
  ball.y = best.cy + ((ball.y - best.cy) / best.dist) * ball.radius;
  return true;
}

/**
 * One movement step of a player (MOVE_STEP_MS) with the keys `input` held:
 * - The velocity turns towards the top speed in the direction of the keys (none: standing still) at
 *   a rate of MOVE_SPEED per ACCELERATION_MS, so from standing still to full speed takes
 *   ACCELERATION_MS, and so does stopping. The top speed is MOVE_SPEED times `speedFactor` (slows);
 *   diagonal is as fast as straight.
 * - `speedFactor` 0 means frozen: the velocity is 0 right away and the ball does not move.
 * - The ball moves by its velocity, blocked by `obstacles` (NPCs and altars) and blocking terrain.
 *   What was blocked is taken off the velocity: running into a wall stops the velocity into it,
 *   along a slanted wall the ball slides on.
 */
export function stepPlayer(ball: Mover, input: MoveInput, obstacles: readonly Circle[], map: GameMap, speedFactor = 1): void {
  if (speedFactor <= 0) {
    ball.vx = 0;
    ball.vy = 0;
    return;
  }
  const dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const length = Math.hypot(dx, dy);
  const top = MOVE_SPEED * speedFactor;
  const targetX = length > 0 ? (dx / length) * top : 0;
  const targetY = length > 0 ? (dy / length) * top : 0;
  // Faster than normal (debug) also accelerates faster, so it still takes ACCELERATION_MS.
  const maxChange = (Math.max(MOVE_SPEED, top) * MOVE_STEP_MS) / ACCELERATION_MS;
  const changeX = targetX - ball.vx;
  const changeY = targetY - ball.vy;
  const change = Math.hypot(changeX, changeY);
  if (change <= maxChange) {
    ball.vx = targetX;
    ball.vy = targetY;
  } else {
    ball.vx += (changeX / change) * maxChange;
    ball.vy += (changeY / change) * maxChange;
  }
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed === 0) return;

  const seconds = MOVE_STEP_MS / 1000;
  const fromX = ball.x;
  const fromY = ball.y;
  moveBy(ball, ball.vx * seconds, ball.vy * seconds, {
    map,
    obstacles,
    blocks: blockedForPlayers,
  });
  // The velocity is what the ball really moved, never faster than it was.
  const movedX = (ball.x - fromX) / seconds;
  const movedY = (ball.y - fromY) / seconds;
  const moved = Math.hypot(movedX, movedY);
  const scale = moved > speed ? speed / moved : 1;
  ball.vx = movedX * scale;
  ball.vy = movedY * scale;
}
