import { decodeRle, parseMap, type GameMap } from "./map";
import * as frelyord from "./frelyordMapData";
import * as town from "./townMapData";

/** Frelyord, the big map, generated from docs/frelyord.png. */
export const FRELYORD_MAP: GameMap = parseMap(frelyord.MAP_WIDTH, frelyord.MAP_HEIGHT, decodeRle(frelyord.MAP_RLE));

/** The starter town, generated from docs/town.png. */
export const TOWN_MAP: GameMap = parseMap(town.MAP_WIDTH, town.MAP_HEIGHT, decodeRle(town.MAP_RLE));

export const MAP_IDS = ["frelyord", "town"] as const;
export type MapId = (typeof MAP_IDS)[number];

export const MAPS: Record<MapId, GameMap> = { frelyord: FRELYORD_MAP, town: TOWN_MAP };

/** New characters start here, and dead characters come back here. */
export const STARTER_MAP: MapId = "town";

export function isMapId(value: unknown): value is MapId {
  return (MAP_IDS as readonly unknown[]).includes(value);
}

/** Teleporting at a Wizard goes to the other map. */
export function otherMap(id: MapId): MapId {
  return id === "frelyord" ? "town" : "frelyord";
}
