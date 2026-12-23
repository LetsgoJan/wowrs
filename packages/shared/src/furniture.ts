import { TILE_SIZE } from "./constants";
import { tileCenter, type GameMap } from "./map";

/**
 * The furniture and decoration inside the houses (see Insides of houses in docs/DESIGN.md). A piece covers whole tiles
 * of the inside. Blocking furniture turns the floor under it into "furniture" terrain, which blocks like a wall; flat
 * things (on or hanging from a wall, a carpet) do not block.
 */

export const FURNITURE_TYPES = [
  "bellows",
  "anvil",
  "coalHeap",
  "quenchTrough",
  "toolRack",
  "workbench",
  "grindstone",
  "swordBarrel",
  "workTable",
  "hangingHerbs",
  "flourSacks",
  "waterBarrel",
  "potShelf",
  "counter",
  "carpet",
  "bench",
  "pottedPlant",
  "desk",
  "strongbox",
  "vaultBars",
  "chest",
  "goldBars",
  "storeCounter",
  "armourStand",
  "displayTable",
  "goodsShelf",
  "crates",
  "bed",
  "messTable",
  "weaponRack",
  "shields",
  "wallMap",
  "strawDummy",
  "arenaBoard",
] as const;
export type FurnitureType = (typeof FURNITURE_TYPES)[number];

export interface Furniture {
  type: FurnitureType;
  /** Its top left tile, and its size in tiles. */
  tileX: number;
  tileY: number;
  width: number;
  height: number;
}

const FLAT: ReadonlySet<FurnitureType> = new Set<FurnitureType>(["toolRack", "hangingHerbs", "potShelf", "carpet", "goodsShelf", "weaponRack", "shields", "wallMap", "arenaBoard"]);

/** Whether each kind of furniture blocks. */
export const FURNITURE: Record<FurnitureType, { blocking: boolean }> = Object.fromEntries(
  FURNITURE_TYPES.map((type) => [type, { blocking: !FLAT.has(type) }]),
) as Record<FurnitureType, { blocking: boolean }>;

/** The middle of a piece (units). */
export function furnitureCenter(f: Furniture): { x: number; y: number } {
  return { x: tileCenter(f.tileX) + ((f.width - 1) * TILE_SIZE) / 2, y: tileCenter(f.tileY) + ((f.height - 1) * TILE_SIZE) / 2 };
}

/** The furniture of a map: none on maps that are not the inside of a house. Set by maps.ts (see registerFurniture). */
const byMap = new WeakMap<GameMap, readonly Furniture[]>();

export function registerFurniture(map: GameMap, furniture: readonly Furniture[]): void {
  byMap.set(map, furniture);
}

export function mapFurniture(map: GameMap): readonly Furniture[] {
  return byMap.get(map) ?? [];
}
