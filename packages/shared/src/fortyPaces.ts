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
export const VILLAGE_PLACE = place(1836, 968, 10);
/** The copy of the town map in which a player fights the sea: nothing can leave the village and its beach (tiles 1765-1882, 917-1033). */
export const BATTLE_MAP: GameMap = {
  ...TOWN_MAP,
  bounds: { left: 1765 * TILE_SIZE, top: 917 * TILE_SIZE, right: 1883 * TILE_SIZE, bottom: 1034 * TILE_SIZE },
};

/** The people in the village: Maud in front of her door, and Aldous and Joren close to her. */
export const VILLAGE_SPOTS: Record<string, QuestPlace> = {
  [MAUD]: place(1848, 952, 10),
  [ALDOUS]: place(1844, 956, 10),
  [JOREN]: place(1841, 962, 10),
  Hilda: place(1835, 967, 10),
  Greta: place(1826, 968, 10),
  Tobias: place(1842, 975, 10),
  Pell: place(1851, 971, 10),
  Edda: place(1818, 980, 10),
  Corin: place(1838, 985, 10),
};
/** The same people on the beach next to the wreck. Aldous does not come. */
export const WRECK_SPOTS: Record<string, QuestPlace> = {
  [JOREN]: place(1567, 1063, 10),
  [MAUD]: place(1557, 1062, 10),
  Hilda: place(1573, 1060, 10),
  Greta: place(1591, 1065, 10),
  Tobias: place(1579, 1062, 10),
  Pell: place(1571, 1066, 10),
  Edda: place(1577, 1066, 10),
  Corin: place(1563, 1060, 10),
};
/** Where the people of the village go to when they come home from the wreck, and where the sea finds them. */
export const HOMECOMING_SPOTS: Record<string, QuestPlace> = {
  ...Object.fromEntries(Object.entries(VILLAGE_SPOTS).filter(([name]) => name !== ALDOUS)),
  [MAUD]: place(1840, 970, 10),
};
/** Aldous with his lamps, at the end of the cape. */
export const ALDOUS_CAPE_SPOT = place(1689, 1201, 10);
/** The door of his house in the village, and that of Maud. */
export const ALDOUS_DOOR = place(1812, 986, 10);
export const MAUD_DOOR = place(1848, 952, 10);

const line = (...tiles: [x: number, y: number][]): Point[] => tiles.map(([x, y]) => ({ x: tileCenter(x), y: tileCenter(y) }));
/** The way from the village to the beach at the wreck: along the coast road. */
const COAST_ROAD: [x: number, y: number][] = [
  [1794, 975], [1789, 980], [1789, 997], [1794, 1009], [1795, 1031], [1792, 1039], [1780, 1051], [1772, 1055], [1748, 1061],
  [1706, 1064], [1666, 1077], [1637, 1077], [1627, 1071], [1622, 1071], [1614, 1063], [1602, 1063],
];
const COAST_ROAD_BACK = [...COAST_ROAD].reverse();
/** How Aldous walks: from his lamps to the young woman on the beach, with her to his house, and then to Maud. */
export const ALDOUS_WALK = {
  toBeach: line([1689, 1201], [1713, 1175], [1714, 1133], [1689, 1108], [1689, 1101], [1698, 1077], [1698, 1071], [1686, 1070], [1666, 1077], [1637, 1077], [1627, 1071], [1622, 1071], [1616, 1065], [1590, 1065], [1586, 1069]),
  toHome: line([1586, 1069], ...COAST_ROAD_BACK, [1806, 975], [1811, 980], [1812, 988]),
  toMaud: line([1812, 988], [1826, 987], [1829, 980], [1847, 966], [1847, 956], [1844, 956]),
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

/** The hold of the Grey Gull: it stands open between the halves of the ship. */
export const HOLD_PLACE = place(1574, 1079, 15);
/** Where the sea left the young woman. */
export const BODY_PLACE = place(1586, 1066, 8);
/** The handcart of the village, on the beach during the plunder. */
export const CART_PLACE = place(1586, 1058, 10);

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
export const WORN_SPOT = place(1685, 1188, 7);

/** Where the sea monsters and the Tide Warden come out of the sea, in the shallow water next to the pier. */
export const LANDING_PLACES: readonly QuestPlace[] = [place(1872, 984, 10), place(1876, 962, 10), place(1871, 990, 10), place(1878, 958, 10)];
export const WARDEN_PLACE = place(1868, 982, 24);

/** On the pier: who finished the quest can call the Tide Warden here. */
export const SUMMON_PLACE = place(1876, 978, 6);
/** Where the Driftmoor Shell brings a player: on the pier, next to the lantern and within reach of it. */
export const SHELL_PLACE = { x: tileCenter(1874), y: tileCenter(979) };

/** The things of the quest that nothing can move through. */
export function questObstacles(map: GameMap): QuestPlace[] {
  return map === TOWN_MAP ? [WESTERN_LIGHTS.high, CAPE_LIGHTS.high] : [];
}
