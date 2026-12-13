import { tileCenter, type GameMap } from "./map";
import { TOWN_MAP } from "./maps";

/**
 * The quest "The Drowned Bell" in Driftmoor Coast (see Quests in docs/DESIGN.md): its places on the
 * town map and the things both the server and the client need to know.
 */

export interface QuestPlace {
  x: number;
  y: number;
  /** How big it is: E works within JOB_START_RANGE of its edge. */
  radius: number;
}

const place = (tileX: number, tileY: number, radius: number): QuestPlace => ({ x: tileCenter(tileX), y: tileCenter(tileY), radius });

/** The names of the people in the quest. */
export const MAREN = "Maren";
export const CORVIN = "Corvin";
export const TIDE_WARDEN = "Tide Warden";
export const DROWNED_SAILOR = "Drowned Sailor";
export const QUEST_NPC_NAMES: readonly string[] = [MAREN, CORVIN, TIDE_WARDEN, DROWNED_SAILOR];

/** Maren stands on the square of the fishing village, Corvin on the beach next to his ship. */
export const MAREN_PLACE = place(852, 965, 10);
export const CORVIN_PLACE = place(786, 1078, 10);

/** Where the Driftmoor Shell brings a player: the square of the village, south of Maren. */
export const VILLAGE_SQUARE = { x: tileCenter(854), y: tileCenter(970) };

/** The doors of the five houses of the fishing village. */
export const VILLAGE_DOORS: readonly QuestPlace[] = [
  place(838, 953, 15),
  place(868, 949, 15),
  place(830, 986, 15),
  place(862, 993, 15),
  place(845, 1001, 15),
];

/** The chest of the smugglers, on the beach of the hidden cove. */
export const CHEST_PLACE = place(578, 1136, 12);

/** The frame for the bell, at the end of the road on the cape. */
export const BELL_PLACE = place(708, 1200, 12);

/** The chest and the frame of the bell: nothing can move through them. */
export function questObstacles(map: GameMap): QuestPlace[] {
  return map === TOWN_MAP ? [CHEST_PLACE, BELL_PLACE] : [];
}

/** Where the Tide Warden comes out of the sea. */
export const WARDEN_PLACE = place(711, 1221, 24);

/** The symbols on the four dials of the chest. */
export const CHEST_SYMBOLS = ["Anchor", "Fish", "Moon", "Wave"] as const;

/** What is carved in the nine stones of the stone circle, clockwise from the stone in the north-west. */
export const STONE_CARVINGS = ["Moon", "Anchor", "Gull", "Sun", "Fish", "Bell", "Star", "Crab", "Wave"] as const;

/** The nine stones, in the order of STONE_CARVINGS. */
export const STONE_PLACES: readonly QuestPlace[] = [
  place(584, 950, 15),
  place(592, 950, 15),
  place(598, 955, 15),
  place(599, 962, 15),
  place(595, 967, 15),
  place(588, 971, 15),
  place(581, 967, 15),
  place(577, 962, 15),
  place(578, 955, 15),
];
