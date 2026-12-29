import { playerRange } from "./bossItems";
import { PROJECTILES, shoots, type CombatStyle } from "./combatStyles";
import { wears, type Equipment } from "./equipment";
import type { GameMap } from "./map";
import { MELEE_RANGE } from "./melee";
import { NPC_TYPES } from "./npcs";
import { clearShot } from "./projectiles";
import type { BallState } from "./protocol";
import { obstaclesNear } from "./obstacles";
import { mapObstacles } from "./workObjects";

/**
 * The aiming help of a tap on a touch screen (see Controls in docs/DESIGN.md): the closest NPC that an attack from here
 * in this style reaches, or null. Never another player, so it does nothing in the arena.
 */
export function closestTarget(
  map: GameMap,
  me: { x: number; y: number; radius: number },
  style: CombatStyle,
  equipment: Equipment,
  balls: readonly BallState[],
): BallState | null {
  const distance = (b: BallState) => Math.hypot(b.x - me.x, b.y - me.y);
  const range = shoots(style) ? playerRange(style, equipment) : MELEE_RANGE;
  const width = shoots(style) ? PROJECTILES[style].radius : 0;
  const close = balls
    .filter((b) => canBeFought(b, equipment) && distance(b) <= range + width + b.radius)
    .sort((a, b) => distance(a) - distance(b));
  if (close.length === 0) return null;
  const obstacles = obstaclesNear(me, range, mapObstacles(map));
  return close.find((b) => clearShot(map, obstacles, me, b, range, width)) ?? null;
}

/** Can a player that wears this hurt this ball now, as far as a client can see? */
function canBeFought(ball: BallState, equipment: Equipment): boolean {
  if (!ball.isNpc || ball.friendly || ball.shielded || ball.evading || ball.health <= 0) return false;
  const spares = NPC_TYPES.find((t) => t.name === ball.name)?.spares;
  return spares === undefined || !wears(spares, equipment);
}
