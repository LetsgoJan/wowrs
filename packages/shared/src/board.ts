import { tileCenter, type GameMap } from "./map";
import { TOWN_MAP } from "./maps";
import { ELDERGROVE_ANCIENT } from "./eldergroveBoss";
import { TIDE_WARDEN } from "./fortyPaces";
import { SOLO_BOSS_NAMES } from "./solo/arenas";

/**
 * The boards in the starter town (see Dev board and News board in docs/DESIGN.md). The dev board: what players and
 * developers want in the game, with votes and comments. The news board: announcements and patch notes, with comments.
 * Close to every boss stands a board for feedback about that boss (see Boss boards), that works like the dev board.
 * All keep their posts in the same way. The server decides everything.
 */

/** The bosses with a board of their own. */
export const BOSS_BOARDS = ["hermit", "bones", "wire", "hour", "dragon", "ancient", "warden"] as const;
export type BossBoard = (typeof BOSS_BOARDS)[number];
/** Which board. */
export type BoardKind = "dev" | "news" | BossBoard;
export const isBossBoard = (kind: BoardKind): kind is BossBoard => (BOSS_BOARDS as readonly string[]).includes(kind);

/** Where the dev board stands: on the square, north-west of the player spawn. Nothing can move through it. */
export const BOARD_PLACE = { x: tileCenter(1437), y: tileCenter(602), radius: 20 };
export const BOARD_HINT = "Press {action} to read the dev board";
/** The news board: across the fountain from the dev board, north-east of the player spawn. */
export const NEWS_BOARD_PLACE = { x: tileCenter(1460), y: tileCenter(602), radius: 20 };
export const NEWS_BOARD_HINT = "Press {action} to read the news board";

/** What the feedback on each boss board is about. The Bone Pit does not tell what comes out of it. */
export const BOSS_BOARD_NAMES: Record<BossBoard, string> = {
  hermit: SOLO_BOSS_NAMES.hermit,
  bones: "The Bone Pit",
  wire: SOLO_BOSS_NAMES.wire,
  hour: SOLO_BOSS_NAMES.hour,
  dragon: "The Dragon",
  ancient: `The ${ELDERGROVE_ANCIENT}`,
  warden: `The ${TIDE_WARDEN}`,
};
const bossPlace = (tileX: number, tileY: number) => ({ x: tileCenter(tileX), y: tileCenter(tileY), radius: 14 });
/** Where the boss boards stand: next to where the fight begins, but never where a boss attacks who only reads. */
export const BOSS_BOARD_PLACES: Record<BossBoard, { x: number; y: number; radius: number }> = {
  hermit: bossPlace(1858, 674),
  bones: bossPlace(1396, 442),
  wire: bossPlace(821, 124),
  hour: bossPlace(1151, 133),
  /** South of the way into the nest, further away than the Dragon notices players. */
  dragon: bossPlace(344, 530),
  /** Next to the path, north of the grove. */
  ancient: bossPlace(876, 766),
  /** In the fishing village, at the pier. */
  warden: bossPlace(1862, 971),
};
export const bossBoardHint = (boss: BossBoard): string => `Press {action} to read the feedback on ${BOSS_BOARD_NAMES[boss]}`;

/**
 * The boards on a map that everybody sees, with what they are. Not that of the Tide Warden: only who defeated him
 * sees it, because it would give the quest away. So it does not block either.
 */
export function mapBoards(map: GameMap): { kind: BoardKind; x: number; y: number; radius: number; hint: string; label: string }[] {
  if (map !== TOWN_MAP) return [];
  return [
    { kind: "dev", ...BOARD_PLACE, hint: BOARD_HINT, label: "Dev board" },
    { kind: "news", ...NEWS_BOARD_PLACE, hint: NEWS_BOARD_HINT, label: "News board" },
    ...BOSS_BOARDS.filter((boss) => boss !== "warden").map((boss) => ({ kind: boss, ...BOSS_BOARD_PLACES[boss], hint: bossBoardHint(boss), label: "Feedback" })),
  ];
}

export function boardObstacles(map: GameMap): { x: number; y: number; radius: number }[] {
  return mapBoards(map).map(({ x, y, radius }) => ({ x, y, radius }));
}

/**
 * The tabs where posts are. Dev board: only developers post in "dev", everybody with an account in "community".
 * News board: only developers post in "announcements"; "patchNotes" come from the deploys.
 * Every boss board has one tab, where everybody with an account posts.
 */
export type BossTab = `boss:${BossBoard}`;
export type BoardTab = "dev" | "community" | "announcements" | "patchNotes" | BossTab;
export const bossTab = (boss: BossBoard): BossTab => `boss:${boss}`;
export const BOARD_TABS: readonly BoardTab[] = ["dev", "community", "announcements", "patchNotes", ...BOSS_BOARDS.map(bossTab)];
/** The tabs of the news board: no votes, the newest first, and developers can change the posts. */
export const NEWS_TABS: readonly BoardTab[] = ["announcements", "patchNotes"];
export const isNewsTab = (tab: BoardTab | BoardList): boolean => (NEWS_TABS as readonly string[]).includes(tab);
/** The lists of the posts that are in the game now: of the dev board, and of each boss board. */
export type ImplementedList = "implemented" | `implemented:${BossBoard}`;
export const bossImplemented = (boss: BossBoard): ImplementedList => `implemented:${boss}`;
/** From which tabs the posts of each of those lists come. */
export const IMPLEMENTED_FROM = Object.fromEntries([
  ["implemented", ["dev", "community"]],
  ...BOSS_BOARDS.map((boss) => [bossImplemented(boss), [bossTab(boss)]]),
]) as Record<ImplementedList, readonly BoardTab[]>;
/** The tabs whose posts can be implemented. */
export const IMPLEMENTABLE_TABS: readonly BoardTab[] = Object.values(IMPLEMENTED_FROM).flat();
/** The lists of the boards: the posts of a tab (without those that are in the game), or those of a board that are. */
export type BoardList = BoardTab | ImplementedList;
export const isImplementedList = (list: BoardList): list is ImplementedList => list in IMPLEMENTED_FROM;
export const BOARD_LISTS: readonly BoardList[] = [...BOARD_TABS, ...(Object.keys(IMPLEMENTED_FROM) as ImplementedList[])];
const listsOfBoss = (boss: BossBoard): readonly BoardList[] => [bossTab(boss), bossImplemented(boss)];
/** The lists of each board, in the order of its tabs. */
export const BOARD_LISTS_OF: Record<BoardKind, readonly BoardList[]> = {
  dev: ["dev", "community", "implemented"],
  news: ["announcements", "patchNotes"],
  hermit: listsOfBoss("hermit"),
  bones: listsOfBoss("bones"),
  wire: listsOfBoss("wire"),
  hour: listsOfBoss("hour"),
  dragon: listsOfBoss("dragon"),
  ancient: listsOfBoss("ancient"),
  warden: listsOfBoss("warden"),
};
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
