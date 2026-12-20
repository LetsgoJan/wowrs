import { BALL_RADIUS } from "./constants";

/**
 * Fire spitters shoot fire bullets. These are the shared rules: where a bullet is at a given
 * time and whether it hits a ball. The server decides the shots and hits; clients only draw.
 */

/** A fire spitter fires this many bullets per second on average, at random moments. */
export const FIRE_SPITTER_SHOTS_PER_SECOND = 6.3;
/** Damage a bullet deals to the player it hits. */
export const BULLET_DAMAGE = 300;
/** Bullet speed in units per second. */
export const BULLET_SPEED = 256;
/** A bullet disappears after travelling this far. */
export const BULLET_RANGE = 600;
export const BULLET_RADIUS = 4;
/** How long a bullet flies if it hits nothing (ms). */
export const BULLET_LIFETIME_MS = (BULLET_RANGE / BULLET_SPEED) * 1000;

/** A bullet as it is fired: from (x, y) in direction (dx, dy) (unit length) at server time firedAt (ms). */
export interface BulletShot {
  id: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
  firedAt: number;
}

/** A bullet that hit a player at server time `time` (ms) and is gone from then on. */
export interface BulletHit {
  id: number;
  time: number;
}

/** Position of a bullet at server time `time` (ms). */
export function bulletPosition(shot: BulletShot, time: number): { x: number; y: number } {
  const travelled = (BULLET_SPEED * (time - shot.firedAt)) / 1000;
  return { x: shot.x + shot.dx * travelled, y: shot.y + shot.dy * travelled };
}

/** Is the bullet flying at server time `time` (fired, and not yet at the end of its range)? */
export function bulletFlying(shot: BulletShot, time: number): boolean {
  return time >= shot.firedAt && time <= shot.firedAt + BULLET_LIFETIME_MS;
}

/**
 * When does the bullet, flying from server time `from` to `to`, first touch a ball at (bx, by)?
 * Returns that time, or null if it does not touch it in that interval. The ball is taken to
 * stand still during the interval.
 */
export function bulletHitTime(shot: BulletShot, from: number, to: number, bx: number, by: number): number | null {
  const start = Math.max(from, shot.firedAt);
  const end = Math.min(to, shot.firedAt + BULLET_LIFETIME_MS);
  if (end < start) return null;
  const p = bulletPosition(shot, start);
  // Solve |p + d * s - b| = r for the distance s along the path, the first s >= 0.
  const r = BALL_RADIUS + BULLET_RADIUS;
  const fx = p.x - bx;
  const fy = p.y - by;
  const b = fx * shot.dx + fy * shot.dy;
  const c = fx * fx + fy * fy - r * r;
  if (c <= 0) return start; // already touching at the start
  const disc = b * b - c;
  if (disc < 0) return null;
  const s = -b - Math.sqrt(disc);
  if (s < 0) return null;
  const time = start + (s / BULLET_SPEED) * 1000;
  return time <= end ? time : null;
}
