/** Quests: what the client is told about them (see Quests in docs/DESIGN.md). The server decides everything. */

export const QUEST_IDS = ["fortyPaces"] as const;
export type QuestId = (typeof QUEST_IDS)[number];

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
  /** The lights on the cape point at the village, for this player. */
  lampsTurned: boolean;
  /** The young woman lies on the beach. */
  bodyOnBeach: boolean;
  /** The handcart of the village stands near the wreck. */
  cartOnBeach: boolean;
  /** How many letters lie at the lamps. */
  lettersAtLamps: number;
  /** How the player ended the quest. */
  ending: QuestEnding | null;
}

/** A conversation, or something else the player reads and answers. */
export interface DialogView {
  speaker: string;
  text: string;
  /** The answers to choose from; there is always at least one. */
  options: string[];
}

/** No dialog has more answers than this. */
export const MAX_DIALOG_OPTIONS = 9;
