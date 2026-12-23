import { BALL_RADIUS } from "./constants";
import type { Element } from "./elements";

/**
 * Melee (see Combat styles in docs/DESIGN.md): a swing hits everybody in a small fan in front of who swings. These are
 * the shared rules; the server decides the swings and hits, clients only draw them.
 */

/** How far a swing of a player reaches, from its middle. */
export const MELEE_RANGE = 40;
/** How wide the fan is (radians): 45 degrees. */
export const MELEE_ANGLE = Math.PI / 4;
/** The time between two swings (ms); NPCs that hit every few seconds have their own. */
export const MELEE_INTERVAL_MS = 1000;
/** The damage (%) that a swing of a player does to each target when it hits one, two, three, or four or more. */
export const SWING_PERCENTS = [100, 85, 70, 60] as const;

/** The factor of the damage that a swing of a player does to each of the targets it hits. */
export function swingFactor(targets: number): number {
  return SWING_PERCENTS[Math.min(Math.max(targets, 1), SWING_PERCENTS.length) - 1] / 100;
}

/** How far a swing of a ball of this size reaches from its middle: as far beyond its edge as that of a player. */
export function meleeRange(radius: number): number {
  return radius + MELEE_RANGE - BALL_RADIUS;
}

/** A swing, at server time `at` (ms), of the ball `id` in (x, y), in the direction `angle` (radians). */
export interface MeleeSwing {
  id: string;
  element: Element;
  x: number;
  y: number;
  angle: number;
  range: number;
  at: number;
  /** It goes all around (the Hydra) instead of a fan. */
  round?: true;
}

/** Does this swing touch this circle? */
export function swingTouches(swing: Pick<MeleeSwing, "x" | "y" | "angle" | "range" | "round">, circle: { x: number; y: number; radius: number }): boolean {
  const dx = circle.x - swing.x;
  const dy = circle.y - swing.y;
  const distance = Math.hypot(dx, dy);
  if (distance > swing.range + circle.radius) return false;
  if (swing.round || distance <= circle.radius) return true;
  // How far it is turned away from the middle of the fan, to either side.
  const off = Math.abs(Math.atan2(dy, dx) - swing.angle) % (2 * Math.PI);
  const beside = Math.min(off, 2 * Math.PI - off) - MELEE_ANGLE / 2;
  if (beside <= 0) return true;
  // Next to the fan: the closest point of its side (a line from the middle, `range` long).
  const along = Math.max(0, Math.min(swing.range, distance * Math.cos(beside)));
  return Math.hypot(distance * Math.cos(beside) - along, distance * Math.sin(beside)) <= circle.radius;
}
