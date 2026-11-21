import { SUPER_HOT_FLOOR_DAMAGE_PERCENT, TILE_SIZE, terrainAt, type GameMap } from "@wowrs/shared";
import type { Ball } from "./ball";

/**
 * Damage from the floor this tick, per ball id: a player whose center is on super hot floor
 * loses SUPER_HOT_FLOOR_DAMAGE_PERCENT of their max health per second. NPCs are not hurt.
 */
export function floorDamage(balls: readonly Ball[], map: GameMap, dtMs: number): Map<string, number> {
  const damage = new Map<string, number>();
  for (const b of balls) {
    if (b.isNpc) continue;
    if (terrainAt(map, Math.floor(b.x / TILE_SIZE), Math.floor(b.y / TILE_SIZE)) !== "superHotFloor") continue;
    damage.set(b.id, (b.maxHealth * SUPER_HOT_FLOOR_DAMAGE_PERCENT) / 100 * (dtMs / 1000));
  }
  return damage;
}

/** Adds the damage per id of `more` to `total`. */
export function addDamage(total: Map<string, number>, more: Map<string, number>): Map<string, number> {
  for (const [id, amount] of more) total.set(id, (total.get(id) ?? 0) + amount);
  return total;
}
