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
  /** The step the player is at, from 1; equal to `steps` + 1 when the quest is done. */
  step: number;
  steps: number;
  stepTitle: string;
  objective: string;
  /** What has to be done in this step, and what is done already. */
  tasks: { text: string; done: boolean }[];
  clues: QuestClue[];
  done: boolean;
  /** The titles of the steps that are done. */
  finished: string[];
  /** The carved stones that glow for this player now (indexes in STONE_CARVINGS). */
  glowing: number[];
  /** This player hung the bell in its frame on the cape (and then keeps seeing it there). */
  bellHangs: boolean;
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
