import { ALDOUS, ALDOUS_CAPE_SPOT, HOLD_PLACE, VILLAGE_PLACE, VILLAGE_SPOTS, WRECK_SPOTS, type QuestPlace } from "@prymoris/shared";
import { STEP, type FortyPacesState } from "./fortyPacesState";

/**
 * Where the people of "Forty Paces" are, which is different for every player (see Quests in
 * docs/DESIGN.md). They stand at fixed spots, and each player only sees the spot that fits its story.
 */

export type Spot = "village" | "cape" | "wreck";

/** Every spot where a person can stand. */
export const PERSON_SPOTS: readonly { name: string; spot: Spot; place: QuestPlace }[] = [
  ...Object.entries(VILLAGE_SPOTS).map(([name, place]) => ({ name, spot: "village" as const, place })),
  ...Object.entries(WRECK_SPOTS).map(([name, place]) => ({ name, spot: "wreck" as const, place })),
  { name: ALDOUS, spot: "cape", place: ALDOUS_CAPE_SPOT },
];

/** A player this near to a place can see it: people do not move between places before its eyes. */
export const SIGHT = 900;

type At = { x: number; y: number };
export const near = (player: At, place: At) => Math.hypot(player.x - place.x, player.y - place.y) <= SIGHT;

/** At which spot this person stands for a player, or null: at none. `walking`: people are walking for this player (see Walks). */
export function whereIs(name: string, s: FortyPacesState | undefined, player: At, walking: boolean): Spot | null {
  const step = s?.step ?? STEP.search;
  if (name === ALDOUS) {
    if (step <= STEP.letter) return "cape";
    if (step === STEP.maud) return walking ? null : s?.linne === "home" ? "village" : "cape";
    return step <= STEP.wreck ? "village" : null;
  }
  if (step <= STEP.asked) return "village";
  // They walk to the wreck together with the player.
  if (step === STEP.wreck && walking) return null;
  if (step === STEP.wreck) return s?.left || !near(player, VILLAGE_PLACE) ? "wreck" : "village";
  // With a crate they walk home together. After the sea came only Maud is left, behind her door.
  return step === STEP.haul && !s?.attacked && !walking && near(player, HOLD_PLACE) ? "wreck" : null;
}
