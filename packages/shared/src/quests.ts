/** Quests: what the client is told about them (see Quests in docs/DESIGN.md). The server decides everything. */

export const QUEST_IDS = ["drownedBell"] as const;
export type QuestId = (typeof QUEST_IDS)[number];

/** Something found on the way that helps with a puzzle, kept in the quest log. */
export interface QuestClue {
  title: string;
  text: string;
}

/** The two ways "The Drowned Bell" can end: Maren is handed over, or may flee. */
export type QuestEnding = "justice" | "mercy";

/** A quest a player has, as its quest log shows it. */
export interface QuestView {
  id: QuestId;
  title: string;
  /** A short summary of what the player knows by now, in paragraphs. It does not tell what to do next. */
  journal: string[];
  /** The clues that can still be of use. */
  clues: QuestClue[];
  done: boolean;
  /** The carved stones that glow for this player now (indexes in STONE_CARVINGS). */
  glowing: number[];
  /** This player hung the bell in its frame on the cape (and then keeps seeing it there). */
  bellHangs: boolean;
  /** This player put the bell in the middle of the stone circle. */
  bellInCircle: boolean;
  /** The pirates in the outpost are asleep, for this player. */
  piratesAsleep: boolean;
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
