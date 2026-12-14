import { tileCenter, type GameMap } from "./map";
import { TOWN_MAP } from "./maps";

/**
 * The dev board in the starter town (see Dev board in docs/DESIGN.md): what players and developers
 * want in the game, with votes and comments. The server decides everything.
 */

/** Where it stands: on the square, north-west of the player spawn. Nothing can move through it. */
export const BOARD_PLACE = { x: tileCenter(755), y: tileCenter(676), radius: 20 };
export const BOARD_HINT = "Press E to read the dev board";

export function boardObstacles(map: GameMap): { x: number; y: number; radius: number }[] {
  return map === TOWN_MAP ? [BOARD_PLACE] : [];
}

/** Only developers post in "dev", everybody with an account in "community". */
export const BOARD_TABS = ["dev", "community"] as const;
export type BoardTab = (typeof BOARD_TABS)[number];
/** The highest score first, or the newest first. */
export const BOARD_SORTS = ["top", "new"] as const;
export type BoardSort = (typeof BOARD_SORTS)[number];

export const BOARD_TITLE_MAX = 80;
export const BOARD_TEXT_MAX = 1000;
export const BOARD_COMMENT_MAX = 500;
/** Items on one page of the list. */
export const BOARD_PAGE_SIZE = 20;
/** An item shows at most this many comments: the last ones. */
export const BOARD_COMMENTS_SHOWN = 200;
/** How long a player waits between two posts, and between two comments (ms). Developers do not wait for a post. */
export const BOARD_POST_INTERVAL_MS = 10 * 60 * 1000;
export const BOARD_COMMENT_INTERVAL_MS = 10 * 1000;

/** Up, neutral or down. */
export type BoardVote = 1 | 0 | -1;

/** Who reads the board: a guest can only read. */
export type BoardRole = "guest" | "player" | "dev";

/** An item in the list. */
export interface BoardItem {
  id: number;
  tab: BoardTab;
  title: string;
  author: string;
  /** Written by a developer. */
  byDev: boolean;
  /** How long ago it was written (ms). */
  age: number;
  /** The votes of everybody together; each counts for the total level of the voter. */
  score: number;
  ownVote: BoardVote;
  comments: number;
  canDelete: boolean;
}

export interface BoardComment {
  id: number;
  author: string;
  byDev: boolean;
  text: string;
  age: number;
  canDelete: boolean;
}

export type BoardRequest =
  /** Look at a page (from 0) of a tab. */
  | { type: "boardList"; tab: BoardTab; sort: BoardSort; page: number }
  /** Look at an item. */
  | { type: "boardOpen"; item: number }
  /** The window is closed. */
  | { type: "boardClose" }
  | { type: "boardVote"; item: number; vote: BoardVote }
  | { type: "boardPost"; tab: BoardTab; title: string; text: string }
  | { type: "boardComment"; item: number; text: string }
  | { type: "boardDelete"; item: number }
  | { type: "boardDeleteComment"; comment: number };

export type BoardReply =
  /** E at the board: open the window. */
  | { type: "board" }
  /** A page of a tab. `votes`: for how much a vote of this player counts. */
  | { type: "boardItems"; tab: BoardTab; sort: BoardSort; page: number; more: boolean; items: BoardItem[]; role: BoardRole; votes: number }
  /** One item, with its text and its comments (the oldest first). */
  | { type: "boardItem"; item: BoardItem; text: string; comments: BoardComment[]; role: BoardRole; votes: number }
  /** The own vote is counted. */
  | { type: "boardVoted"; item: number; score: number; ownVote: BoardVote }
  /** What was written is on the board: `item` is where. */
  | { type: "boardDone"; done: "post" | "comment"; item: number }
  /** This item is deleted. */
  | { type: "boardGone"; item: number }
  | { type: "boardError"; text: string };

export function isBoardRequest(msg: { type: string }): msg is BoardRequest {
  return msg.type.startsWith("board");
}

const isId = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) > 0;
const isTab = (value: unknown): value is BoardTab => (BOARD_TABS as readonly unknown[]).includes(value);

/** Reads a message about the board from a client; null when it is not (a right) one. */
export function parseBoardRequest(msg: Record<string, unknown>): BoardRequest | null {
  const { tab, sort, page, item, comment, vote, title, text } = msg;
  switch (msg.type) {
    case "boardList":
      if (!isTab(tab) || !(BOARD_SORTS as readonly unknown[]).includes(sort)) return null;
      return Number.isSafeInteger(page) && (page as number) >= 0 && (page as number) < 1e6 ? { type: "boardList", tab, sort: sort as BoardSort, page: page as number } : null;
    case "boardOpen":
    case "boardDelete":
      return isId(item) ? { type: msg.type, item } : null;
    case "boardClose":
      return { type: "boardClose" };
    case "boardVote":
      return isId(item) && (vote === 1 || vote === 0 || vote === -1) ? { type: "boardVote", item, vote } : null;
    case "boardPost":
      return isTab(tab) && typeof title === "string" && typeof text === "string" ? { type: "boardPost", tab, title, text } : null;
    case "boardComment":
      return isId(item) && typeof text === "string" ? { type: "boardComment", item, text } : null;
    case "boardDeleteComment":
      return isId(comment) ? { type: "boardDeleteComment", comment } : null;
    default:
      return null;
  }
}

/** Cuts a text off at `max` characters, without breaking one in two. */
function cut(text: string, max: number): string {
  return text.length <= max ? text : [...text].slice(0, max).join("").trimEnd();
}

/** A title: one line. */
export function cleanBoardTitle(raw: string): string {
  return cut(raw.replace(/\s+/g, " ").trim(), BOARD_TITLE_MAX);
}

/** A text of several lines, with at most one empty line between them. */
export function cleanBoardText(raw: string, max: number): string {
  return cut(raw.replace(/\r\n?/g, "\n").replace(/[^\S\n]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim(), max);
}
