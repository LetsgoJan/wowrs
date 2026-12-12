import { decodeRle, parseMap, type GameMap } from "./map";
import * as world from "./mapData";
import * as town from "./townMapData";

/** The game world, generated from docs/map.png. */
export const WORLD_MAP: GameMap = parseMap(world.MAP_WIDTH, world.MAP_HEIGHT, decodeRle(world.MAP_RLE));

/** The starter town, generated from docs/town.png. */
export const TOWN_MAP: GameMap = parseMap(town.MAP_WIDTH, town.MAP_HEIGHT, decodeRle(town.MAP_RLE));

export const MAP_IDS = ["world", "town"] as const;
export type MapId = (typeof MAP_IDS)[number];

export const MAPS: Record<MapId, GameMap> = { world: WORLD_MAP, town: TOWN_MAP };

/** New characters start here, and dead characters come back here. */
export const STARTER_MAP: MapId = "town";

export function isMapId(value: unknown): value is MapId {
  return (MAP_IDS as readonly unknown[]).includes(value);
}

/** Teleporting at a Wizard goes to the other map. */
export function otherMap(id: MapId): MapId {
  return id === "world" ? "town" : "world";
}
