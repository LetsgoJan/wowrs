import { TILE_SIZE } from "./constants";
import { tileCenter, type GameMap } from "./map";
import { TOWN_MAP } from "./maps";
import { polylineLength, type Point } from "./polyline";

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
/** The way from the village to the beach at the wreck: along the coast road. */
const COAST_ROAD: [x: number, y: number][] = [
  [814, 975], [809, 980], [809, 997], [814, 1009], [815, 1031], [812, 1039], [800, 1051], [792, 1055], [768, 1061],
  [726, 1064], [686, 1077], [657, 1077], [647, 1071], [642, 1071], [634, 1063], [622, 1063],
];
const COAST_ROAD_BACK = [...COAST_ROAD].reverse();
/** How Aldous walks: from his lamps to the young woman on the beach, with her to his house, and then to Maud. */
export const ALDOUS_WALK = {
  toBeach: line([709, 1201], [733, 1175], [734, 1133], [709, 1108], [709, 1101], [718, 1077], [718, 1071], [706, 1070], [686, 1077], [657, 1077], [647, 1071], [642, 1071], [636, 1065], [610, 1065], [606, 1069]),
  toHome: line([606, 1069], ...COAST_ROAD_BACK, [826, 975], [831, 980], [832, 988]),
  toMaud: line([832, 988], [846, 987], [849, 980], [867, 966], [867, 956], [864, 956]),
};

/** Where everybody walks in the group, next to the line of the road (tiles): so they all have their own way, and nobody walks in somebody else. */
const IN_GROUP: Record<string, [x: number, y: number]> = {
  [JOREN]: [0.1, 0.2],
  [MAUD]: [2.4, 0.1],
  Hilda: [2.2, 2.3],
  Greta: [-0.2, 2.5],
  Tobias: [-2.4, 1.9],
  Pell: [-2.3, -0.4],
  Edda: [0.3, -2.2],
  Corin: [2.5, -2.1],
};

/** How the people of the village walk home from the wreck. */
export const HOMECOMING_WALKS: Record<string, Point[]> = Object.fromEntries(
  Object.entries(HOMECOMING_SPOTS).map(([name, { x, y }]) => {
    const [dx, dy] = IN_GROUP[name];
    const road = line(...COAST_ROAD_BACK.map(([tileX, tileY]): [number, number] => [tileX + dx, tileY + dy]));
    return [name, [{ x: WRECK_SPOTS[name].x, y: WRECK_SPOTS[name].y }, ...road, { x, y }]];
  }),
);
/** How they walk from the village to the wreck: the same way back. Maud first goes around the racks with fish. */
export const PLUNDER_WALKS: Record<string, Point[]> = Object.fromEntries(
  Object.entries(HOMECOMING_WALKS).map(([name, way]) => [name, [...(name === MAUD ? [{ x: VILLAGE_SPOTS[MAUD].x, y: VILLAGE_SPOTS[MAUD].y }] : []), ...[...way].reverse()]]),
);

/** How much later each of them leaves (units of walking), so that they come onto the road together, as a group. */
export function groupDelays(walks: Record<string, Point[]>): Record<string, number> {
  // The road and the spot at the end come last.
  const toRoad = Object.entries(walks).map(([name, way]) => [name, polylineLength(way.slice(0, way.length - COAST_ROAD.length))] as const);
  const longest = Math.max(...toRoad.map(([, length]) => length));
  return Object.fromEntries(toRoad.map(([name, length]) => [name, longest - length]));
}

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

/** Where the sea monsters and the Tide Warden come out of the sea, in the shallow water next to the pier. */
export const LANDING_PLACES: readonly QuestPlace[] = [place(892, 984, 10), place(896, 962, 10), place(891, 990, 10), place(898, 958, 10)];
export const WARDEN_PLACE = place(888, 982, 24);

/** On the pier: who finished the quest can call the Tide Warden here. */
export const SUMMON_PLACE = place(896, 978, 6);
/** Where the Driftmoor Shell brings a player: on the pier, next to the lantern and within reach of it. */
export const SHELL_PLACE = { x: tileCenter(894), y: tileCenter(979) };

/** The things of the quest that nothing can move through. */
export function questObstacles(map: GameMap): QuestPlace[] {
  return map === TOWN_MAP ? [WESTERN_LIGHTS.high, CAPE_LIGHTS.high] : [];
}
