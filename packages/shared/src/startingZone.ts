import { TILE_SIZE } from "./constants";
import type { Element } from "./elements";
import { playerSpawnPoint, tileCenter, type Bounds, type GameMap, type Marker } from "./map";
import { TOWN_MAP } from "./maps";
import type { SoloBoss } from "./solo/arenas";
import type { CrewJobId } from "./crew/jobs";
import { DEFAULT_REGEN_PERCENT } from "./stats";
import type { NewcomerStep } from "./tutorial";

/**
 * The starting zone (see Start of the game in docs/DESIGN.md): a clearing in the forest south-west of Driftmoor where
 * new characters begin. A wall that nobody sees closes its only way out until the player defeated the Wizard there.
 */

/** Around the clearing; only its south side is not in the forest: the wall across the road (tiles 1450-1669, 780-974), where the road goes in between the trees. */
export const STARTING_ZONE: Bounds = { left: 1450 * TILE_SIZE, top: 780 * TILE_SIZE, right: 1670 * TILE_SIZE, bottom: 975 * TILE_SIZE };

/** The map of the town as it is for a player that cannot leave the starting zone, also in its private battle with the Wizard. */
export const STARTING_ZONE_MAP: GameMap = { ...TOWN_MAP, bounds: STARTING_ZONE };

/** The map a player walks on: a map with the wall of the starting zone, as long as it did not defeat the Wizard. */
export function mapForNewcomer(map: GameMap, step: NewcomerStep | undefined): GameMap {
  return map === TOWN_MAP && step === "trial" ? STARTING_ZONE_MAP : map;
}

function markerPlace(map: GameMap, type: Marker): { x: number; y: number } | null {
  const marker = map.markers.find((m) => m.type === type);
  return marker ? { x: tileCenter(marker.tileX), y: tileCenter(marker.tileY) } : null;
}

/** Where a player appears on a map: a new character in its first steps in the starting zone, if the map has one. */
export function spawnPointFor(map: GameMap, step: NewcomerStep | undefined): { x: number; y: number } {
  return (step && markerPlace(map, "newcomerSpawn")) || playerSpawnPoint(map);
}

/** Where the Wizard of the starting zone stands. */
export const NEWCOMER_WIZARD_PLACE = { ...markerPlace(TOWN_MAP, "newcomerWizardSpawn")!, radius: 10 };
/** Where the Wizard of Driftmoor stands. */
export const TOWN_WIZARD_PLACE = { ...markerPlace(TOWN_MAP, "wizardSpawn")!, radius: 10 };

/** The element every new character begins with. */
export const STARTER_ELEMENT: Element = "earth";
/** The element of the Wizard in the battle. */
export const TRIAL_ELEMENT: Element = "fire";
/** A wall that nobody sees shows from this distance between the player and the wall (units). */
export const WALL_SIGHT = 80;
/** Until the Wizard is defeated a player regenerates this many times as fast, to train quickly. */
export const TRAINING_REGEN_FACTOR = 3;

/** The health regen (% of max health per second) of a player in its first steps on a map: none in the battle with the Wizard. */
export function newcomerRegenPercent(map: GameMap, step: NewcomerStep): number {
  if (step !== "trial") return DEFAULT_REGEN_PERCENT;
  return map === STARTING_ZONE_MAP ? 0 : DEFAULT_REGEN_PERCENT * TRAINING_REGEN_FACTOR;
}

/** What a player reads when the Wizard defeated it. */
export const TRIAL_DEATH_TEXT = "You died to the tutorial boss! Level up a bit by fighting other mobs or just play better!";
/** What a player reads when it dies on its way from the starting zone to the Wizard in Driftmoor. */
export const ROAD_DEATH_TEXT = "Stay on the road! The road to Driftmoor is dangerous!";

/** The advice below "You died." for a player at this step (`inTrial`: it died in the battle with the Wizard), or null. */
export function deathAdvice(step: NewcomerStep | undefined, inTrial: boolean): string | null {
  if (inTrial) return TRIAL_DEATH_TEXT;
  return step === "road" ? ROAD_DEATH_TEXT : null;
}
/** What the Wizard calls when a player comes near the wall. */
export const STAY_SPEECH = "Sorry, can't let you leave yet. Talk to me first!";
/** What a player in its first steps is told when it wants to recall. */
export const NEWCOMER_RECALL_NOTICE = "You can recall once you talked to the Wizard in Driftmoor.";

/** What a private battle is: the sea in the village, the Wizard of the starting zone, a solo boss in its arena, or a crew job on its field. Only who is in it sees it. */
export type PrivateBattle = "village" | "trial" | SoloBoss | CrewJobId;
