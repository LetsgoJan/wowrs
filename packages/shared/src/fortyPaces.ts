import { TILE_SIZE } from "./constants";
import { tileCenter, type GameMap } from "./map";
import { TOWN_MAP } from "./maps";
import type { Point } from "./polyline";

/**
 * The quest "Forty Paces" in Driftmoor Coast (see Quests in docs/DESIGN.md): its places on the
 * town map and the names of its people and monsters.
 */

export interface QuestPlace {
  x: number;
  y: number;
  /** How big it is: E works within JOB_START_RANGE of its edge. */
  radius: number;
}

const place = (tileX: number, tileY: number, radius: number): QuestPlace => ({ x: tileCenter(tileX), y: tileCenter(tileY), radius });

export const ALDOUS = "Aldous";
export const MAUD = "Maud";
export const JOREN = "Joren";
/** The other six people of the fishing village. */
export const VILLAGERS = ["Hilda", "Greta", "Tobias", "Pell", "Edda", "Corin"] as const;
export type Villager = (typeof VILLAGERS)[number];

export const TIDE_WARDEN = "Tide Warden";
export const DROWNED_SAILOR = "Drowned Sailor";
export const DEEP_CRAWLER = "Deep Crawler";
export const TIDE_BRUTE = "Tide Brute";
export const SEA_MONSTER_NAMES: readonly string[] = [TIDE_WARDEN, DROWNED_SAILOR, DEEP_CRAWLER, TIDE_BRUTE];
export const QUEST_NPC_NAMES: readonly string[] = [ALDOUS, MAUD, JOREN, ...VILLAGERS, ...SEA_MONSTER_NAMES];

/** The middle of the fishing village. */
export const VILLAGE_PLACE = place(856, 968, 10);
/** The copy of the town map in which a player fights the sea: nothing can leave the village and its beach (tiles 785-902, 917-1033). */
export const BATTLE_MAP: GameMap = {
  ...TOWN_MAP,
  bounds: { left: 785 * TILE_SIZE, top: 917 * TILE_SIZE, right: 903 * TILE_SIZE, bottom: 1034 * TILE_SIZE },
};

/** The people in the village: Maud in front of her door, and Aldous and Joren close to her. */
export const VILLAGE_SPOTS: Record<string, QuestPlace> = {
  [MAUD]: place(868, 952, 10),
  [ALDOUS]: place(864, 956, 10),
  [JOREN]: place(861, 962, 10),
  Hilda: place(855, 967, 10),
  Greta: place(846, 968, 10),
  Tobias: place(862, 975, 10),
  Pell: place(871, 971, 10),
  Edda: place(838, 980, 10),
  Corin: place(858, 985, 10),
};
/** The same people on the beach next to the wreck. Aldous does not come. */
export const WRECK_SPOTS: Record<string, QuestPlace> = {
  [JOREN]: place(587, 1063, 10),
  [MAUD]: place(577, 1062, 10),
  Hilda: place(593, 1060, 10),
  Greta: place(611, 1065, 10),
  Tobias: place(599, 1062, 10),
  Pell: place(591, 1066, 10),
  Edda: place(597, 1066, 10),
  Corin: place(583, 1060, 10),
};
/** Where the people of the village go to when they come home from the wreck, and where the sea finds them. */
export const HOMECOMING_SPOTS: Record<string, QuestPlace> = {
  ...Object.fromEntries(Object.entries(VILLAGE_SPOTS).filter(([name]) => name !== ALDOUS)),
  [MAUD]: place(860, 970, 10),
};
/** Aldous with his lamps, at the end of the cape. */
export const ALDOUS_CAPE_SPOT = place(709, 1201, 10);
/** The door of his house in the village, and that of Maud. */
export const ALDOUS_DOOR = place(832, 986, 10);
export const MAUD_DOOR = place(868, 952, 10);

const line = (...tiles: [x: number, y: number][]): Point[] => tiles.map(([x, y]) => ({ x: tileCenter(x), y: tileCenter(y) }));
/** The way from the beach at the wreck to the village, as far as the first houses. */
const BEACH_TO_VILLAGE: [x: number, y: number][] = [[764, 1036], [802, 1025], [805, 1023], [809, 1019], [810, 1016], [812, 985], [815, 978], [819, 976]];
/** How Aldous walks: from his lamps to the young woman on the beach, with her to his house, and then to Maud. */
export const ALDOUS_WALK = {
  toBeach: line([709, 1201], [732, 1154], [736, 1137], [733, 1131], [671, 1070], [606, 1069]),
  toHome: line([606, 1069], ...BEACH_TO_VILLAGE, [829, 976], [831, 977], [833, 980], [832, 988]),
  toMaud: line([832, 988], [864, 956]),
};

/** How the people of the village walk home from the wreck. */
export const HOMECOMING_WALKS: Record<string, Point[]> = Object.fromEntries(
  Object.entries(HOMECOMING_SPOTS).map(([name, { x, y }]) => [name, [{ x: WRECK_SPOTS[name].x, y: WRECK_SPOTS[name].y }, ...line([620, 1062], ...BEACH_TO_VILLAGE), { x, y }]]),
);

/** How they walk from the village to the wreck: the same way back. Maud first goes around the racks with fish. */
export const PLUNDER_WALKS: Record<string, Point[]> = Object.fromEntries(
  Object.entries(HOMECOMING_WALKS).map(([name, way]) => [name, [...(name === MAUD ? [{ x: VILLAGE_SPOTS[MAUD].x, y: VILLAGE_SPOTS[MAUD].y }] : []), ...[...way].reverse()]]),
);

/** The hold of the Grey Gull. */
export const HOLD_PLACE = place(581, 1071, 15);
/** Where the sea left the young woman. */
export const BODY_PLACE = place(606, 1066, 8);
/** The handcart of the village, on the beach during the plunder. */
export const CART_PLACE = place(606, 1058, 10);

/**
 * Two leading lights: the high lamp stands fast, the low one can be lifted. Who sees one right above
 * the other is in the channel: on the line from the high lamp over the low one, out to sea.
 */
export interface LeadingLights {
  high: QuestPlace;
  low: QuestPlace;
}

/** The pairs of lamps on a map, from its markers, from west to east. Each high lamp belongs to the low lamp nearest to it. */
export function leadingLights(map: GameMap): LeadingLights[] {
  const lamps = (type: "highLamp" | "lowLamp", radius: number) => map.markers.filter((m) => m.type === type).map((m) => place(m.tileX, m.tileY, radius));
  const lows = lamps("lowLamp", 7);
  const distance = (a: QuestPlace, b: QuestPlace) => Math.hypot(a.x - b.x, a.y - b.y);
  return lamps("highLamp", 8)
    .map((high) => ({ high, low: lows.reduce((best, low) => (distance(high, low) < distance(high, best) ? low : best)) }))
    .sort((a, b) => a.high.x - b.high.x);
}

/** The western lights lead a ship from the sea to the coast, and those on the cape from there through the pass. */
export const [WESTERN_LIGHTS, CAPE_LIGHTS] = leadingLights(TOWN_MAP);
/** The lamps of Aldous, on the cape. */
export const { high: HIGH_LAMP, low: LOW_LAMP } = CAPE_LIGHTS;
/** The other worn spot on the cape: with the low lamp here, the lights lead a ship onto the beach where the Grey Gull lies. */
export const WORN_SPOT = place(705, 1188, 7);

/** Where the Driftmoor Shell brings a player: on the cape, near the lamps. */
export const SHELL_PLACE = { x: tileCenter(711), y: tileCenter(1192) };

/** Where the sea monsters and the Tide Warden come out of the sea, in the shallow water next to the pier. */
export const LANDING_PLACES: readonly QuestPlace[] = [place(892, 984, 10), place(893, 962, 10), place(891, 990, 10), place(894, 958, 10)];
export const WARDEN_PLACE = place(888, 982, 24);

/** On the pier: who finished the quest can call the Tide Warden here. */
export const SUMMON_PLACE = place(896, 978, 6);

/** The things of the quest that nothing can move through. */
export function questObstacles(map: GameMap): QuestPlace[] {
  return map === TOWN_MAP ? [WESTERN_LIGHTS.high, CAPE_LIGHTS.high] : [];
}
