import { COVE_PLACES, LOCK_SYMBOLS, STONE_CARVINGS, type ItemType, type QuestEnding } from "@wowrs/shared";
import { isSelection, shuffled } from "./bellPuzzles";

/** How far a player is in "The Drowned Bell" (see Quests in docs/DESIGN.md): what is saved of it. */

/** The steps, in order. During `wreck` the pieces, the clues, the clapper and the Smith come in any order. */
export const STEP = {
  friend: 0,
  /** Rackham has to be found. */
  rackham: 1,
  /** He wants to eat before he tells anything. */
  hungry: 2,
  /** Everything that has to be gathered to make the bell whole. */
  wreck: 3,
  /** The bell is whole, and nobody knows yet that its magic is gone. */
  silent: 4,
  /** The bell went clonk. The Wizard knows why. */
  wizard: 5,
  stones: 6,
  bell: 7,
  maren: 8,
  done: 9,
} as const;

/** The items that only belong in the inventory during the quest. */
export const BELL_QUEST_ITEMS: readonly ItemType[] = ["bellPiece", "drownedBell", "bellClapper"];

/** The creatures that each have a piece of the bell. */
export const THIEVES = [
  { name: "Goblin", plural: "Goblins" },
  { name: "Crab", plural: "Crabs" },
  { name: "Crow", plural: "Crows" },
] as const;

/** Who has which of the three lockClues. */
export const CLUE = { rackham: 0, cove: 1, pirates: 2 } as const;
export const CLUE_COUNT = 3;

/** This many barrels of ale and the pirates are asleep. The player is never told how many. */
export const ALE_NEEDED = 28;

/** States saved before the story changed have an older version, or none (see parseDrownedBell). */
const VERSION = 3;

export interface DrownedBellState {
  version: typeof VERSION;
  /** The step the player is at (see STEP). */
  step: number;
  /** The thieves whose piece of the bell the player has (indexes in THIEVES). */
  pieces: number[];
  /** The clues about the lock that the player has (see CLUE). */
  clues: number[];
  /** The hiding place in the cove that has the clue (an index in COVE_PLACES). */
  cove: number;
  /** The barrels of ale that the pirates drank. */
  ale: number;
  /** The player took the clapper out of the locked room. */
  clapper: boolean;
  /** The order of the symbols that opens the locked room (indexes in LOCK_SYMBOLS). */
  lock: number[];
  /** The order to touch the stones in (indexes in STONE_CARVINGS). */
  verse: number[];
  /** How many stones the player touched in the right order. */
  stones: number;
  /** The bell stands in the middle of the stone circle. */
  placed: boolean;
  /** The bell hangs in the frame on the cape. Only who hung it sees it. */
  hung: boolean;
  /** What the player chose in the end. */
  ending: QuestEnding | null;
}

export function startDrownedBell(random: () => number): DrownedBellState {
  // The first step, the talk with Bess, is done.
  return {
    version: VERSION,
    step: STEP.rackham,
    pieces: [],
    clues: [],
    cove: Math.floor(random() * COVE_PLACES.length),
    ale: 0,
    clapper: false,
    lock: shuffled(LOCK_SYMBOLS.length, random),
    verse: shuffled(STONE_CARVINGS.length, random),
    stones: 0,
    placed: false,
    hung: false,
    ending: null,
  };
}

/** The pirates sleep from their last barrel until the bell wakes them. */
export function piratesAsleep(s: DrownedBellState): boolean {
  return s.ale >= ALE_NEEDED && s.step <= STEP.bell;
}

/** Is this a whole number from 0 to `max`? */
function isCount(value: unknown, max: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= max;
}

/** A quest that was done in an older version of the story stays done. */
function doneBefore(ending: QuestEnding): DrownedBellState {
  return {
    ...startDrownedBell(() => 0),
    step: STEP.done,
    pieces: THIEVES.map((_, i) => i),
    clues: Object.values(CLUE),
    ale: ALE_NEEDED,
    clapper: true,
    stones: STONE_CARVINGS.length,
    hung: true,
    ending,
  };
}

/** The endings as they were saved in the older versions of the story. */
const OLD_ENDINGS: Record<string, QuestEnding> = { truth: "justice", secret: "mercy", justice: "justice", mercy: "mercy" };

/**
 * Reads a saved state; undefined when it is missing or not right. From before the story changed
 * only a quest that was done still counts (it stays done); the others begin again.
 */
export function parseDrownedBell(raw: unknown): DrownedBellState | undefined {
  if (typeof raw !== "object" || raw === null) return undefined;
  const s = raw as Partial<Record<keyof DrownedBellState, unknown>>;
  if (s.version === undefined || s.version === 2) {
    return typeof s.ending === "string" && Object.hasOwn(OLD_ENDINGS, s.ending) ? doneBefore(OLD_ENDINGS[s.ending]) : undefined;
  }
  const { step, pieces, clues, cove, ale, lock, verse, stones } = s;
  if (s.version !== VERSION || !isCount(step, STEP.done) || !isCount(stones, STONE_CARVINGS.length)) return undefined;
  if (!isCount(cove, COVE_PLACES.length - 1) || !isCount(ale, ALE_NEEDED)) return undefined;
  if (!isSelection(lock, LOCK_SYMBOLS.length, LOCK_SYMBOLS.length)) return undefined;
  if (!isSelection(verse, STONE_CARVINGS.length, STONE_CARVINGS.length)) return undefined;
  if (!Array.isArray(pieces) || !isSelection(pieces, THIEVES.length, pieces.length)) return undefined;
  if (!Array.isArray(clues) || !isSelection(clues, CLUE_COUNT, clues.length)) return undefined;
  const ending = s.ending === "justice" || s.ending === "mercy" ? s.ending : null;
  if ((step === STEP.done) !== (ending !== null)) return undefined;
  return {
    version: VERSION,
    step,
    pieces,
    clues,
    cove,
    ale,
    clapper: s.clapper === true,
    lock,
    verse,
    stones,
    placed: s.placed === true,
    hung: s.hung === true,
    ending,
  };
}
