import type { ItemType, QuestEnding } from "@prymoris/shared";

/** How far a player is in "Forty Paces" (see Quests in docs/DESIGN.md): what is saved of it. */

/** The steps, in order. Without a state the player did not promise Aldous anything yet. */
export const STEP = {
  /** The player looks at the Grey Gull and the beach. */
  search: 1,
  /** The player has the letter with the thirteen gulls. */
  letter: 2,
  /** Aldous knows that a letter is missing: he brings Linne home, and goes to Maud. */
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

const VERSION = 1;
const LINNE = ["beach", "carried", "home"] as const;

export interface FortyPacesState {
  version: typeof VERSION;
  /** The step the player is at (see STEP). */
  step: number;
  /** The player left the village after Joren asked: everybody but Aldous is at the wreck. */
  left: boolean;
  /** The player saw the sea come into the village. From then on its people are gone, for this player. */
  attacked: boolean;
  /** Where the young woman from the beach is: Aldous carries her to his house. */
  linne: (typeof LINNE)[number];
  /** Maud told everything. */
  confessed: boolean;
  ending: QuestEnding | null;
}

export function startFortyPaces(): FortyPacesState {
  return { version: VERSION, step: STEP.search, left: false, attacked: false, linne: "beach", confessed: false, ending: null };
}

/** Only while Aldous is on his way she can be somewhere else than the step tells. */
function parseLinne(step: number, raw: unknown): FortyPacesState["linne"] {
  if (step < STEP.maud) return "beach";
  return step === STEP.maud ? (LINNE.find((l) => l === raw) ?? "home") : "home";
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
    linne: parseLinne(s.step, s.linne),
    confessed: s.confessed === true,
    ending,
  };
}

/** Can a player have this item, with this state of the quest? Some items only exist during a part of it. */
export function belongsInStep(item: ItemType, s: FortyPacesState | undefined): boolean {
  if (item === "gullLetter") return s?.step === STEP.letter;
  if (item === "salvage") return s?.step === STEP.haul;
  return true;
}
