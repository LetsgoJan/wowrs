import { tileCenter, type GameMap } from "./map";
import { TOWN_MAP } from "./maps";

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
/** The other eight people of the fishing village. */
export const VILLAGERS = ["Hilda", "Osric", "Greta", "Tobias", "Wenna", "Pell", "Edda", "Corin"] as const;
export type Villager = (typeof VILLAGERS)[number];

export const TIDE_WARDEN = "Tide Warden";
export const DROWNED_SAILOR = "Drowned Sailor";
export const DEEP_CRAWLER = "Deep Crawler";
export const TIDE_BRUTE = "Tide Brute";
export const SEA_MONSTER_NAMES: readonly string[] = [TIDE_WARDEN, DROWNED_SAILOR, DEEP_CRAWLER, TIDE_BRUTE];
export const QUEST_NPC_NAMES: readonly string[] = [ALDOUS, MAUD, JOREN, ...VILLAGERS, ...SEA_MONSTER_NAMES];

/** The middle of the fishing village. */
export const VILLAGE_PLACE = place(856, 968, 10);
/** The people in the village: Maud in front of her door, and Aldous and Joren close to her. */
export const VILLAGE_SPOTS: Record<string, QuestPlace> = {
  [MAUD]: place(868, 952, 10),
  [ALDOUS]: place(864, 956, 10),
  [JOREN]: place(861, 962, 10),
  Hilda: place(855, 967, 10),
  Osric: place(847, 957, 10),
  Greta: place(846, 968, 10),
  Tobias: place(862, 975, 10),
  Wenna: place(852, 973, 10),
  Pell: place(871, 971, 10),
  Edda: place(838, 980, 10),
  Corin: place(858, 985, 10),
};
/** The same people on the beach next to the wreck. Aldous does not come. */
export const WRECK_SPOTS: Record<string, QuestPlace> = {
  [JOREN]: place(788, 1077, 10),
  [MAUD]: place(778, 1076, 10),
  Hilda: place(794, 1074, 10),
  Osric: place(773, 1080, 10),
  Greta: place(812, 1079, 10),
  Tobias: place(800, 1076, 10),
  Wenna: place(804, 1074, 10),
  Pell: place(792, 1080, 10),
  Edda: place(798, 1080, 10),
  Corin: place(784, 1074, 10),
};
/** Aldous with his lamps, at the end of the road on the cape. */
export const ALDOUS_CAPE_SPOT = place(707, 1195, 10);
/** The door of his house in the village. */
export const ALDOUS_DOOR = place(832, 986, 10);

/** The hold of the Grey Gull. */
export const HOLD_PLACE = place(782, 1085, 15);
/** Where the sea left the young woman. */
export const BODY_PLACE = place(807, 1080, 8);
/** The handcart of the village, on the beach during the plunder. */
export const CART_PLACE = place(807, 1072, 10);

/** The leading lights: the high lamp stands fast, the low one can be lifted. */
export const HIGH_LAMP = place(713, 1185, 8);
/** Where the low lamp belongs, and the other worn spot in the grass. */
export const LOW_LAMP = place(713, 1200, 7);
export const WORN_SPOT = place(696, 1200, 7);
/** Where the low lamp stands when the lights point at the village. */
export const TURNED_LAMP = place(721, 1173, 7);

/** Where the Driftmoor Shell brings a player: on the road of the cape, near the lamps. */
export const SHELL_PLACE = { x: tileCenter(708), y: tileCenter(1190) };

/** Where the sea monsters and the Tide Warden come out of the sea, in the shallow water next to the pier. */
export const LANDING_PLACES: readonly QuestPlace[] = [place(892, 984, 10), place(893, 962, 10), place(891, 990, 10), place(894, 958, 10)];
export const WARDEN_PLACE = place(888, 982, 24);

/** On the pier: who finished the quest can call the Tide Warden here. */
export const SUMMON_PLACE = place(896, 978, 6);

/** The things of the quest that nothing can move through. */
export function questObstacles(map: GameMap): QuestPlace[] {
  return map === TOWN_MAP ? [HIGH_LAMP] : [];
}
