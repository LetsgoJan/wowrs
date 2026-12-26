import { tileCenter, type GameMap } from "./map";
import { TOWN_MAP } from "./maps";

/**
 * The boards in the starter town (see Dev board and News board in docs/DESIGN.md). The dev board: what players and
 * developers want in the game, with votes and comments. The news board: announcements and patch notes, with comments.
 * Both keep their posts in the same way. The server decides everything.
 */

/** Which board. */
export type BoardKind = "dev" | "news";

/** Where the dev board stands: on the square, north-west of the player spawn. Nothing can move through it. */
export const BOARD_PLACE = { x: tileCenter(1437), y: tileCenter(602), radius: 20 };
export const BOARD_HINT = "Press {action} to read the dev board";
/** The news board: across the fountain from the dev board, north-east of the player spawn. */
export const NEWS_BOARD_PLACE = { x: tileCenter(1460), y: tileCenter(602), radius: 20 };
export const NEWS_BOARD_HINT = "Press {action} to read the news board";

/** The boards on a map, with what they are. */
export function mapBoards(map: GameMap): { kind: BoardKind; x: number; y: number; radius: number; hint: string; label: string }[] {
  if (map !== TOWN_MAP) return [];
  return [
    { kind: "dev", ...BOARD_PLACE, hint: BOARD_HINT, label: "Dev board" },
    { kind: "news", ...NEWS_BOARD_PLACE, hint: NEWS_BOARD_HINT, label: "News board" },
  ];
}

export function boardObstacles(map: GameMap): { x: number; y: number; radius: number }[] {
  return mapBoards(map).map(({ x, y, radius }) => ({ x, y, radius }));
}

/**
 * The tabs where posts are. Dev board: only developers post in "dev", everybody with an account in "community".
 * News board: only developers post in "announcements"; "patchNotes" come from the deploys.
 */
export const BOARD_TABS = ["dev", "community", "announcements", "patchNotes"] as const;
export type BoardTab = (typeof BOARD_TABS)[number];
/** The tabs of the news board: no votes, the newest first, and developers can change the posts. */
export const NEWS_TABS: readonly BoardTab[] = ["announcements", "patchNotes"];
export const isNewsTab = (tab: BoardTab | BoardList): boolean => (NEWS_TABS as readonly string[]).includes(tab);
/** The lists of the boards: the posts of a tab (on the dev board those that are not in the game yet), or all that are. */
export const BOARD_LISTS = [...BOARD_TABS, "implemented"] as const;
export type BoardList = (typeof BOARD_LISTS)[number];
/** The lists of each board, in the order of its tabs. */
export const BOARD_LISTS_OF: Record<BoardKind, readonly BoardList[]> = { dev: ["dev", "community", "implemented"], news: ["announcements", "patchNotes"] };
/** The highest score first, or the newest first (the last implemented under "implemented"). */
export const BOARD_SORTS = ["top", "new"] as const;
export type BoardSort = (typeof BOARD_SORTS)[number];

export const BOARD_TITLE_MAX = 80;
export const BOARD_TEXT_MAX = 1000;
/** A post on the news board can be longer: patch notes are. */
export const NEWS_TEXT_MAX = 5000;
export const BOARD_COMMENT_MAX = 500;
/** Items on one page of the list. */
export const BOARD_PAGE_SIZE = 20;
/** An item shows at most this many comments: the last ones. */
export const BOARD_COMMENTS_SHOWN = 200;
/** How long a player waits between two comments (ms). Posts need no wait. */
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
  /** A developer can change posts on the news board. */
  canEdit: boolean;
  /** How long ago it was implemented (ms); null: it is not. Nobody can vote on it any more then. */
  implementedAge: number | null;
}

export interface BoardComment {
  id: number;
  author: string;
  byDev: boolean;
  text: string;
  age: number;
  canDelete: boolean;
  /** Written after the post was implemented. */
  afterImplemented: boolean;
}

export type BoardRequest =
  /** Look at a page (from 0) of a list. */
  | { type: "boardList"; tab: BoardList; sort: BoardSort; page: number }
  /** Look at an item. */
  | { type: "boardOpen"; item: number }
  /** The window is closed. */
  | { type: "boardClose" }
  | { type: "boardVote"; item: number; vote: BoardVote }
  | { type: "boardPost"; tab: BoardTab; title: string; text: string }
  /** A developer changes a post on the news board. */
  | { type: "boardEdit"; item: number; title: string; text: string }
  | { type: "boardComment"; item: number; text: string }
  | { type: "boardDelete"; item: number }
  /** A developer tells that a post is in the game now, or is not after all. */
  | { type: "boardImplemented"; item: number; implemented: boolean }
  | { type: "boardDeleteComment"; comment: number };

export type BoardReply =
  /** E at a board: open its window. */
  | { type: "board"; board: BoardKind }
  /** A page of a list. `votes`: for how much a vote of this player counts. */
  | { type: "boardItems"; tab: BoardList; sort: BoardSort; page: number; more: boolean; items: BoardItem[]; role: BoardRole; votes: number }
  /** One item, with its text and its comments (the oldest first). */
  | { type: "boardItem"; item: BoardItem; text: string; comments: BoardComment[]; role: BoardRole; votes: number }
  /** The own vote is counted. */
  | { type: "boardVoted"; item: number; score: number; ownVote: BoardVote }
  /** What was written is on the board: `item` is where. */
  | { type: "boardDone"; done: "post" | "comment" | "edit"; item: number }
  /** This item is deleted. */
  | { type: "boardGone"; item: number }
  | { type: "boardError"; text: string };

export function isBoardRequest(msg: { type: string }): msg is BoardRequest {
  return msg.type.startsWith("board");
}

const isId = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) > 0;
const isList = (value: unknown): value is BoardList => (BOARD_LISTS as readonly unknown[]).includes(value);
const isTab = (value: unknown): value is BoardTab => (BOARD_TABS as readonly unknown[]).includes(value);

/** Reads a message about the board from a client; null when it is not (a right) one. */
export function parseBoardRequest(msg: Record<string, unknown>): BoardRequest | null {
  const { tab, sort, page, item, comment, vote, title, text, implemented } = msg;
  switch (msg.type) {
    case "boardList":
      if (!isList(tab) || !(BOARD_SORTS as readonly unknown[]).includes(sort)) return null;
      return Number.isSafeInteger(page) && (page as number) >= 0 && (page as number) < 1e6 ? { type: "boardList", tab, sort: sort as BoardSort, page: page as number } : null;
    case "boardOpen":
    case "boardDelete":
      return isId(item) ? { type: msg.type, item } : null;
    case "boardClose":
      return { type: "boardClose" };
    case "boardVote":
      return isId(item) && (vote === 1 || vote === 0 || vote === -1) ? { type: "boardVote", item, vote } : null;
    case "boardImplemented":
      return isId(item) && typeof implemented === "boolean" ? { type: "boardImplemented", item, implemented } : null;
    case "boardPost":
      return isTab(tab) && typeof title === "string" && typeof text === "string" ? { type: "boardPost", tab, title, text } : null;
    case "boardEdit":
      return isId(item) && typeof title === "string" && typeof text === "string" ? { type: "boardEdit", item, title, text } : null;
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
