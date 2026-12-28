import { ALDOUS_CAPE_SPOT, type QuestPlace } from "./fortyPaces";
import type { MapId } from "./maps";

/** Quests: what the client is told about them (see Quests in docs/DESIGN.md). The server decides everything. */

export const QUEST_IDS = ["fortyPaces"] as const;
export type QuestId = (typeof QUEST_IDS)[number];

/** Where each quest can be begun. */
export const QUEST_STARTS: Record<QuestId, { mapId: MapId; place: QuestPlace }> = {
  fortyPaces: { mapId: "town", place: ALDOUS_CAPE_SPOT },
};

/** A text the player found, kept in the quest log. */
export interface QuestClue {
  title: string;
  text: string;
}

/** The two ways "Forty Paces" can end: the player takes the treasure of the village and says nothing, or kills Maud. */
export type QuestEnding = "treasure" | "death";

/** A quest a player has, as its quest log shows it. */
export interface QuestView {
  id: QuestId;
  title: string;
  /** What the player saw and heard, in paragraphs. No conclusions, and not what to do next. */
  journal: string[];
  /** The letters the player has read. */
  clues: QuestClue[];
  done: boolean;
  /** The young woman lies on the beach. */
  bodyOnBeach: boolean;
  /** Aldous carries her home. */
  bodyCarried: boolean;
  /** The handcart of the village stands near the wreck. */
  cartOnBeach: boolean;
  /** The thirteen letters lie at the lamps. */
  lettersAtLamps: boolean;
  /** The Tide Warden is beaten: the player sees the board about him. */
  wardenBeaten: boolean;
  /** How the player ended the quest. */
  ending: QuestEnding | null;
}

/** The pictures a dialog can show: the client draws them. */
export type DialogPicture = "combatTriangle" | "elementCircle" | "elementRows";

/** A conversation, or something else the player reads and answers. */
export interface DialogView {
  speaker: string;
  text: string;
  /** A picture below the text. */
  picture?: DialogPicture;
  /** The answers to choose from; there is always at least one. */
  options: string[];
}

/** No dialog has more answers than this. */
export const MAX_DIALOG_OPTIONS = 9;
