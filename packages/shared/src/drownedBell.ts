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

/** The names of the people and the monsters in the quest. */
export const BESS = "Bess";
export const PIRATE = "Pirate";
export const RACKHAM = "Rackham";
/** She hides in her house: the player only hears her behind the door. */
export const MAREN = "Maren";
export const TIDE_WARDEN = "Tide Warden";
export const DROWNED_SAILOR = "Drowned Sailor";
export const QUEST_NPC_NAMES: readonly string[] = [BESS, PIRATE, RACKHAM, MAREN, TIDE_WARDEN, DROWNED_SAILOR];

/** The pirate outpost, on the island in the sea: Bess and two of her pirates on the square. */
export const BESS_PLACE = place(868, 1186, 10);
export const PIRATE_PLACES: readonly QuestPlace[] = [place(860, 1193, 10), place(878, 1192, 10)];
/** Rackham stands on the beach next to his ship. */
export const RACKHAM_PLACE = place(788, 1077, 10);
/** The locked room in the wreck of his ship. */
export const CABIN_DOOR = place(782, 1085, 15);
/** The door of Maren's house, in the fishing village. */
export const MAREN_DOOR = place(868, 949, 15);

/** Where a part of the code can be hidden, in the pirate cove: a chest, a barrel and a crate. */
export const COVE_PLACES: readonly QuestPlace[] = [place(578, 1136, 12), place(573, 1158, 9), place(586, 1128, 10)];

/** The frame for the bell, at the end of the road on the cape. */
export const BELL_PLACE = place(708, 1200, 12);
/** Where the Driftmoor Shell brings a player: on the road of the cape, near the bell. */
export const SHELL_PLACE = { x: tileCenter(708), y: tileCenter(1193) };

/** The things of the quest that nothing can move through. */
export function questObstacles(map: GameMap): QuestPlace[] {
  return map === TOWN_MAP ? [...COVE_PLACES, BELL_PLACE] : [];
}

/** Where the Tide Warden comes out of the sea. */
export const WARDEN_PLACE = place(711, 1221, 24);

/** The symbols on the four dials of the locked room. */
export const LOCK_SYMBOLS = ["Anchor", "Fish", "Moon", "Wave"] as const;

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

/** The middle of the stone circle, where the bell has to stand to get its magic back. */
export const CIRCLE_PLACE = place(588, 960, 10);
