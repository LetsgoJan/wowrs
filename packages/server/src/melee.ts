import { MELEE_INTERVAL_MS, meleeRange, projectileReach, swingTouches, type Circle, type GameMap, type MeleeSwing } from "@prymoris/shared";
import type { Ball } from "./ball";

/** Melee (see Combat styles in docs/DESIGN.md): how a ball swings, and who can be hit by it. World deals the damage. */

/** A swing of this ball at the point (toX, toY), at server time `at`; it reaches `rangeFactor` times as far as normal. An NPC with many heads (the Hydra) swings all around. */
export function swingAt(ball: Ball, toX: number, toY: number, at: number, rangeFactor = 1): MeleeSwing {
  return {
    id: ball.id,
    element: ball.element,
    x: ball.x,
    y: ball.y,
    angle: Math.atan2(toY - ball.y, toX - ball.x),
    range: meleeRange(ball.radius) * rangeFactor,
    at,
    ...(ball.brain?.fullAttackOnEach ? { round: true as const } : {}),
  };
}

/** Does this swing hit this ball? Walls and obstacles between them stop it, like a projectile. */
export function swingHits(swing: MeleeSwing, target: Circle, map: GameMap, obstacles: readonly Circle[]): boolean {
  if (!swingTouches(swing, target)) return false;
  const distance = Math.hypot(target.x - swing.x, target.y - swing.y);
  const way = distance - target.radius;
  if (way <= 0) return true;
  return projectileReach(map, obstacles, swing.x, swing.y, (target.x - swing.x) / distance, (target.y - swing.y) / distance, way, 0) >= way;
}

/** The time between two swings of a ball (ms). */
export function swingIntervalMs(ball: Ball): number {
  return ball.brain?.hitIntervalMs ?? MELEE_INTERVAL_MS;
}
