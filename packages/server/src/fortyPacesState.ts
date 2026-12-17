import type { ItemType, QuestEnding } from "@wowrs/shared";

/** How far a player is in "Forty Paces" (see Quests in docs/DESIGN.md): what is saved of it. */

/** The steps, in order. Without a state the player did not promise Aldous anything yet. */
export const STEP = {
  /** The player looks at the Grey Gull and the beach. */
  search: 1,
  /** The player has the letter with the thirteen gulls. */
  letter: 2,
  /** Aldous knows that a letter is missing: he goes to Maud. */
  maud: 3,
  /** He wants to hear it from Joren. */
  joren: 4,
  /** Joren asked the player to come along to the wreck. */
  asked: 5,
  /** The village empties the Grey Gull. */
  wreck: 6,
  /** The player brings a crate to the village, and the sea comes. */
  haul: 7,
  /** The Tide Warden is beaten: Maud is the only one left. */
  confession: 8,
  done: 9,
} as const;

/** The items that only belong in the inventory during one step of the quest, with that step. */
const QUEST_ITEM_STEPS: Partial<Record<ItemType, number>> = { gullLetter: STEP.letter, salvage: STEP.haul };

/** Can a player have this item, with this state of the quest? */
export function belongsInStep(item: ItemType, s: FortyPacesState | undefined): boolean {
  const step = QUEST_ITEM_STEPS[item];
  return step === undefined || step === s?.step;
}

const VERSION = 1;

export interface FortyPacesState {
  version: typeof VERSION;
  /** The step the player is at (see STEP). */
  step: number;
  /** The player left the village after Joren asked: everybody but Aldous is at the wreck. */
  left: boolean;
  /** The player saw the sea come into the village. From then on its people are gone, for this player. */
  attacked: boolean;
  /** The player has the twelfth letter. */
  twelfth: boolean;
  /** The player laid the twelfth letter between the others, at the lamps. */
  laid: boolean;
  /** The player put the low lamp back. */
  lampBack: boolean;
  ending: QuestEnding | null;
}

export function startFortyPaces(): FortyPacesState {
  return { version: VERSION, step: STEP.search, left: false, attacked: false, twelfth: false, laid: false, lampBack: false, ending: null };
}

/** Reads a saved state; undefined when it is missing or not right. */
export function parseFortyPaces(raw: unknown): FortyPacesState | undefined {
  if (typeof raw !== "object" || raw === null) return undefined;
  const s = raw as Partial<Record<keyof FortyPacesState, unknown>>;
  if (s.version !== VERSION || typeof s.step !== "number" || !Object.values<number>(STEP).includes(s.step)) return undefined;
  const ending = s.ending === "treasure" || s.ending === "death" ? s.ending : null;
  if ((s.step === STEP.done) !== (ending !== null)) return undefined;
  return {
    version: VERSION,
    step: s.step,
    left: s.left === true,
    attacked: s.attacked === true || s.step > STEP.haul,
    twelfth: s.twelfth === true,
    laid: s.laid === true,
    lampBack: s.lampBack === true,
    ending,
  };
}

/** Do the lights on the cape point at the village, for this player? */
export function lampsTurned(s: FortyPacesState | undefined): boolean {
  return s !== undefined && s.step >= STEP.haul && !s.lampBack;
}
