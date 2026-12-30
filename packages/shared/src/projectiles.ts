import { PROJECTILES } from "./combatStyles";
import type { Element } from "./elements";
import { BLOCKING_TERRAINS, type GameMap } from "./map";
import { movingHitTime } from "./movingHit";
import { terrainAtPoint } from "./terrainShape";

/**
 * The projectiles of ranged and magic (see Combat styles in docs/DESIGN.md). These are the shared rules: where a
 * projectile is at a given time, how far it can fly, and when it touches a ball. The server decides the shots and
 * hits; clients only draw them.
 */

export type ShootingStyle = keyof typeof PROJECTILES;

/** A projectile as it is shot: from (x, y) in direction (dx, dy) (unit length) at server time firedAt (ms), `reach` units far. */
export interface ProjectileShot {
  id: number;
  style: ShootingStyle;
  element: Element;
  x: number;
  y: number;
  dx: number;
  dy: number;
  firedAt: number;
  /** How far it flies when it hits no ball: its range, or less when a wall is in the way. */
  reach: number;
  /** Only when a player shot it: who (it is seen shooting). Not for a jump to a second enemy. */
  by?: string;
}

/** A projectile that hit a ball at server time `time` (ms) and is gone from then on. */
export interface ProjectileEnd {
  id: number;
  time: number;
}

/** When it stops flying when it hits no ball (ms of server time). */
export function projectileEndTime(shot: ProjectileShot): number {
  return shot.firedAt + (shot.reach / PROJECTILES[shot.style].speed) * 1000;
}

export function projectilePosition(shot: ProjectileShot, time: number): { x: number; y: number } {
  const travelled = Math.min(shot.reach, (PROJECTILES[shot.style].speed * Math.max(0, time - shot.firedAt)) / 1000);
  return { x: shot.x + shot.dx * travelled, y: shot.y + shot.dy * travelled };
}

export function projectileFlying(shot: ProjectileShot, time: number): boolean {
  return time >= shot.firedAt && time <= projectileEndTime(shot);
}

/**
 * Do projectiles fly over this point? Not over terrain that blocks players, except water and lava, not through the gates
 * of the town, and not off the map.
 */
export function projectilePasses(map: GameMap, x: number, y: number): boolean {
  const terrain = terrainAtPoint(map, x, y);
  if (terrain === null || terrain === "gate") return false;
  return !BLOCKING_TERRAINS.has(terrain) || terrain === "water" || terrain === "lava";
}

/** Steps (units) in which the way of a projectile is checked for walls. */
const REACH_STEP = 4;

/**
 * How far a projectile from (x, y) in direction (dx, dy) can fly, at most `range`: until its middle comes on terrain
 * it does not pass, or it touches one of `obstacles`.
 */
export function projectileReach(
  map: GameMap,
  obstacles: readonly { x: number; y: number; radius: number }[],
  x: number,
  y: number,
  dx: number,
  dy: number,
  range: number,
  radius: number,
): number {
  let reach = range;
  for (const o of obstacles) {
    const s = circleHit(x - o.x, y - o.y, dx, dy, o.radius + radius);
    if (s !== null) reach = Math.min(reach, s);
  }
  for (let s = 0; s < reach; s += REACH_STEP) {
    if (!projectilePasses(map, x + dx * s, y + dy * s)) return s;
  }
  return reach;
}

/**
 * Would a projectile hit a ball at (bx, by) that stands still, shot at its middle by a shooter at (x, y) with this radius
 * and range? Not when terrain or an obstacle stops it before it touches the ball, or the ball is out of range: there is
 * no clear shot. The projectile is as wide as `projectileRadius`, so the way has to be wide enough for it.
 */
export function clearShot(
  map: GameMap,
  obstacles: readonly { x: number; y: number; radius: number }[],
  shooter: { x: number; y: number; radius: number },
  target: { x: number; y: number; radius: number },
  range: number,
  projectileRadius: number,
): boolean {
  const length = Math.hypot(target.x - shooter.x, target.y - shooter.y);
  if (length === 0) return true;
  const dx = (target.x - shooter.x) / length;
  const dy = (target.y - shooter.y) / length;
  const x = shooter.x + dx * shooter.radius;
  const y = shooter.y + dy * shooter.radius;
  const touch = circleHit(x - target.x, y - target.y, dx, dy, target.radius + projectileRadius);
  if (touch === null) return false;
  return touch <= projectileReach(map, obstacles, x, y, dx, dy, Math.max(0, range - shooter.radius), projectileRadius);
}

/** The distance s >= 0 along (dx, dy) from a point at (fx, fy) from a circle's middle where it touches the circle, or null. */
function circleHit(fx: number, fy: number, dx: number, dy: number, r: number): number | null {
  const b = fx * dx + fy * dy;
  const c = fx * fx + fy * fy - r * r;
  if (c <= 0) return 0;
  const disc = b * b - c;
  if (disc < 0) return null;
  const s = -b - Math.sqrt(disc);
  return s >= 0 ? s : null;
}

/**
 * When does the projectile, flying from server time `from` to `to`, first touch a ball of radius `ballRadius` that is at
 * (bx, by) at `to`? Returns that time, or null. `was` is where the ball was at `from`: it moves in between. Without it
 * the ball stands still.
 */
export function projectileHitTime(
  shot: ProjectileShot,
  from: number,
  to: number,
  bx: number,
  by: number,
  ballRadius: number,
  was?: { x: number; y: number },
): number | null {
  const { speed, radius } = PROJECTILES[shot.style];
  const start = Math.max(from, shot.firedAt);
  const end = Math.min(to, projectileEndTime(shot));
  return movingHitTime(projectilePosition(shot, start), shot.dx * speed, shot.dy * speed, start, end, { x: bx, y: by }, was, from, to, ballRadius + radius);
}
