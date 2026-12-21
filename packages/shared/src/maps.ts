import { decodeRle, parseMap, type GameMap } from "./map";
import * as frelyord from "./frelyordMapData";
import * as town from "./townMapData";
import { SMITHY_PLAN, buildInterior } from "./interiors";

/** Frelyord, the big map, generated from docs/frelyord.png. */
export const FRELYORD_MAP: GameMap = parseMap(frelyord.MAP_WIDTH, frelyord.MAP_HEIGHT, decodeRle(frelyord.MAP_RLE));

/** The starter town, generated from docs/town.png. */
export const TOWN_MAP: GameMap = parseMap(town.MAP_WIDTH, town.MAP_HEIGHT, decodeRle(town.MAP_RLE));

/** The inside of the smithy (see Inside the smithy in docs/DESIGN.md): its map and its door on both sides. */
export const SMITHY = buildInterior(TOWN_MAP, SMITHY_PLAN);
export const SMITHY_MAP: GameMap = SMITHY.map;

export const MAP_IDS = ["frelyord", "town", "smithy"] as const;
export type MapId = (typeof MAP_IDS)[number];

export const MAPS: Record<MapId, GameMap> = { frelyord: FRELYORD_MAP, town: TOWN_MAP, smithy: SMITHY_MAP };

/** A door between two maps: where it is (units, its middle), and where a player that goes through it comes out. */
export interface Door {
  from: MapId;
  x: number;
  y: number;
  to: MapId;
  arrive: { x: number; y: number };
  /** What E does there. */
  hint: string;
}

/** The doors between maps: the smithy's, from the town into it and back. */
export const DOORS: readonly Door[] = [
  { from: "town", x: SMITHY.outside.x, y: SMITHY.outside.y, to: "smithy", arrive: SMITHY.inside.arrive, hint: "Press E to enter" },
  { from: "smithy", x: SMITHY.inside.x, y: SMITHY.inside.y, to: "town", arrive: SMITHY.outside.arrive, hint: "Press E to leave" },
];

/** New characters start here, and dead characters come back here. */
export const STARTER_MAP: MapId = "town";

export function isMapId(value: unknown): value is MapId {
  return (MAP_IDS as readonly unknown[]).includes(value);
}

/** Teleporting at a Wizard goes to the other big map. */
export function otherMap(id: MapId): MapId {
  return id === "town" ? "frelyord" : "town";
}
