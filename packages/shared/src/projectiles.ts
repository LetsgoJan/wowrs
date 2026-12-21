import { PROJECTILES } from "./combatStyles";
import type { Element } from "./elements";
import { BLOCKING_TERRAINS, type GameMap, type Terrain } from "./map";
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
  /**
   * Where it leaves the terrain of its shooter (units; left out: it does not, or its shooter walks on every terrain).
   * Beyond it, it only hits who walks on every terrain (the sea monsters): against safe spots, see Combat styles.
   */
  floorReach?: number;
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

/** Until when it can hit a ball that does not walk on every terrain: when it leaves the terrain of its shooter (ms). */
export function projectileFloorEndTime(shot: ProjectileShot): number {
  return shot.firedAt + ((shot.floorReach ?? shot.reach) / PROJECTILES[shot.style].speed) * 1000;
}

export function projectilePosition(shot: ProjectileShot, time: number): { x: number; y: number } {
  const travelled = Math.min(shot.reach, (PROJECTILES[shot.style].speed * Math.max(0, time - shot.firedAt)) / 1000);
  return { x: shot.x + shot.dx * travelled, y: shot.y + shot.dy * travelled };
}

export function projectileFlying(shot: ProjectileShot, time: number): boolean {
  return time >= shot.firedAt && time <= projectileEndTime(shot);
}

/** Do projectiles fly over this point? Not over terrain that blocks players, except water and lava, and not off the map. */
export function projectilePasses(map: GameMap, x: number, y: number): boolean {
  const terrain = terrainAtPoint(map, x, y);
  if (terrain === null) return false;
  return !BLOCKING_TERRAINS.has(terrain) || terrain === "water" || terrain === "lava";
}

/**
 * How far a projectile from (x, y) in direction (dx, dy) stays on `floors`: the terrain under its shooter, and the terrains
 * it shoots over (the Dragon: lava). The distance where its middle first comes on other terrain, or undefined when that is
 * not within `reach`.
 */
export function projectileFloorReach(map: GameMap, floors: readonly Terrain[], x: number, y: number, dx: number, dy: number, reach: number): number | undefined {
  for (let s = 0; s < reach; s += REACH_STEP) {
    const terrain = terrainAtPoint(map, x + dx * s, y + dy * s);
    if (terrain === null || !floors.includes(terrain)) return s;
  }
  return undefined;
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
 * When does the projectile, flying from server time `from` to `to`, first touch a ball of radius `ballRadius` at
 * (bx, by)? Returns that time, or null. The ball is taken to stand still during the interval.
 */
export function projectileHitTime(shot: ProjectileShot, from: number, to: number, bx: number, by: number, ballRadius: number): number | null {
  const start = Math.max(from, shot.firedAt);
  const end = Math.min(to, projectileEndTime(shot));
  if (end < start) return null;
  const p = projectilePosition(shot, start);
  const s = circleHit(p.x - bx, p.y - by, shot.dx, shot.dy, ballRadius + PROJECTILES[shot.style].radius);
  if (s === null) return null;
  const time = start + (s / PROJECTILES[shot.style].speed) * 1000;
  return time <= end ? time : null;
}
