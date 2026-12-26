import { TILE_SIZE } from "./constants";
import type { MapId } from "./maps";

/**
 * The arena behind the barracks (see Arena in docs/DESIGN.md): the only place where players can hurt each other. A
 * regular hexagon on the map of the town, closed by a wall; the back door of the barracks is the only way in.
 */

/** Its middle (units), and the distance from there to a corner, wall included. */
export const ARENA = { x: 1391.5 * TILE_SIZE, y: (549 - 11 * Math.sqrt(3)) * TILE_SIZE, radius: 22 * TILE_SIZE } as const;

/** Who comes in cannot be hurt for this long, or until it attacks. */
export const ARENA_SAFE_MS = 3000;
/** After a hit of another player nobody can leave for this long. */
export const ARENA_STAY_MS = 5000;
export const ARENA_STAY_NOTICE = `You cannot leave the arena within ${ARENA_STAY_MS / 1000} seconds after a hit.`;
/** A swing of a player in the arena reaches this many times as far, so its fan is this many times as big. */
export const ARENA_SWING_FACTOR = 2;
/** Nobody heals in the arena: no regeneration and no health potions. */
export const ARENA_POTION_NOTICE = "Health potions do not work in the arena.";

/** Is this place (units) in the arena? Its wall and the back door count too. */
export function inArena(mapId: MapId, x: number, y: number): boolean {
  if (mapId !== "town") return false;
  const dx = Math.abs(x - ARENA.x);
  const dy = Math.abs(y - ARENA.y);
  const inner = (ARENA.radius * Math.sqrt(3)) / 2;
  return dy <= inner && (Math.sqrt(3) * dx + dy) / 2 <= inner;
}
