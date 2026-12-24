import { decodeRle, parseMap, type GameMap } from "./map";
import * as frelyord from "./frelyordMapData";
import * as town from "./townMapData";
import { registerFurniture } from "./furniture";
import { BANK_PLAN, BARRACKS_PLAN, KITCHEN_PLAN, SMITHY_PLAN, STORE_PLAN, buildInterior, type Interior } from "./interiors";

/** Frelyord, the big map, generated from docs/frelyord.png. */
export const FRELYORD_MAP: GameMap = parseMap(frelyord.MAP_WIDTH, frelyord.MAP_HEIGHT, decodeRle(frelyord.MAP_RLE));

/** The starter town, generated from docs/town.png. */
export const TOWN_MAP: GameMap = parseMap(town.MAP_WIDTH, town.MAP_HEIGHT, decodeRle(town.MAP_RLE));

/** The houses of the town with an inside (see Insides of houses in docs/DESIGN.md). */
export const INTERIOR_IDS = ["smithy", "kitchen", "bank", "store", "barracks"] as const;
export type InteriorId = (typeof INTERIOR_IDS)[number];

/** The insides of the houses: their maps and their doors on both sides. */
export const INTERIORS: Record<InteriorId, Interior> = {
  smithy: buildInterior(TOWN_MAP, SMITHY_PLAN),
  kitchen: buildInterior(TOWN_MAP, KITCHEN_PLAN),
  bank: buildInterior(TOWN_MAP, BANK_PLAN),
  store: buildInterior(TOWN_MAP, STORE_PLAN),
  barracks: buildInterior(TOWN_MAP, BARRACKS_PLAN),
};
for (const id of INTERIOR_IDS) registerFurniture(INTERIORS[id].map, INTERIORS[id].furniture);
export const SMITHY = INTERIORS.smithy;
export const SMITHY_MAP: GameMap = SMITHY.map;
export const KITCHEN = INTERIORS.kitchen;
export const KITCHEN_MAP: GameMap = KITCHEN.map;
export const BANK_HOUSE = INTERIORS.bank;
export const BANK_MAP: GameMap = BANK_HOUSE.map;
export const STORE = INTERIORS.store;
export const STORE_MAP: GameMap = STORE.map;
export const BARRACKS = INTERIORS.barracks;
export const BARRACKS_MAP: GameMap = BARRACKS.map;

export const MAP_IDS = ["frelyord", "town", ...INTERIOR_IDS] as const;
export type MapId = (typeof MAP_IDS)[number];

export const MAPS: Record<MapId, GameMap> = {
  frelyord: FRELYORD_MAP,
  town: TOWN_MAP,
  ...(Object.fromEntries(INTERIOR_IDS.map((id) => [id, INTERIORS[id].map])) as Record<InteriorId, GameMap>),
};

export const MAP_NAMES: Record<MapId, string> = {
  frelyord: "Frelyord",
  town: "Driftmoor",
  smithy: "Smithy",
  kitchen: "Kitchen",
  bank: "Bank",
  store: "General Store",
  barracks: "Barracks",
};

/** Whether a map is the inside of a house. */
export function isInterior(id: MapId): id is InteriorId {
  return (INTERIOR_IDS as readonly string[]).includes(id);
}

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

/** The doors between maps: those of the houses with an inside, from the town into them and back; the back door of the barracks goes to the arena. */
export const DOORS: readonly Door[] = INTERIOR_IDS.flatMap((id): Door[] => {
  const { outside, inside, back } = INTERIORS[id];
  return [
    { from: "town", x: outside.x, y: outside.y, to: id, arrive: inside.arrive, hint: "Press {action} to enter" },
    { from: id, x: inside.x, y: inside.y, to: "town", arrive: outside.arrive, hint: "Press {action} to leave" },
    ...(back
      ? [
          { from: id, x: back.inside.x, y: back.inside.y, to: "town" as const, arrive: back.outside.arrive, hint: "Press {action} to enter the arena" },
          { from: "town" as const, x: back.outside.x, y: back.outside.y, to: id, arrive: back.inside.arrive, hint: "Press {action} to leave the arena" },
        ]
      : []),
  ];
});

/** New characters start here, and dead characters come back here. */
export const STARTER_MAP: MapId = "town";

export function isMapId(value: unknown): value is MapId {
  return (MAP_IDS as readonly unknown[]).includes(value);
}

/** Teleporting at a Wizard goes to the other big map. */
export function otherMap(id: MapId): MapId {
  return id === "town" ? "frelyord" : "town";
}
