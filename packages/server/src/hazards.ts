import { BOG_SLOW_PERCENT, SNOW_SLOW_PERCENT, SUPER_HOT_FLOOR_DAMAGE_PERCENT, terrainAtPoint, type GameMap } from "@prymoris/shared";
import type { Ball } from "./ball";

function floorUnder(b: Ball, map: GameMap) {
  return terrainAtPoint(map, b.x, b.y);
}

/**
 * Damage from the floor this tick, per ball id: a player whose center is on super hot floor
 * loses SUPER_HOT_FLOOR_DAMAGE_PERCENT of their max health per second. NPCs are not hurt.
 */
export function floorDamage(balls: readonly Ball[], map: GameMap, dtMs: number): Map<string, number> {
  const damage = new Map<string, number>();
  for (const b of balls) {
    if (b.isNpc) continue;
    if (floorUnder(b, map) !== "superHotFloor") continue;
    damage.set(b.id, (b.maxHealth * SUPER_HOT_FLOOR_DAMAGE_PERCENT) / 100 * (dtMs / 1000));
  }
  return damage;
}

/**
 * Factor for a player's movement speed from the floor under their center: snow slows by
 * SNOW_SLOW_PERCENT, bog by BOG_SLOW_PERCENT. It multiplies with other slows. NPCs are not slowed.
 */
export function floorSpeedFactor(b: Ball, map: GameMap): number {
  if (b.isNpc) return 1;
  const floor = floorUnder(b, map);
  const slow = floor === "snow" ? SNOW_SLOW_PERCENT : floor === "bog" ? BOG_SLOW_PERCENT : 0;
  return 1 - slow / 100;
}

/** Adds the damage per id of `more` to `total`. */
export function addDamage(total: Map<string, number>, more: Map<string, number>): Map<string, number> {
  for (const [id, amount] of more) total.set(id, (total.get(id) ?? 0) + amount);
  return total;
}
