import { isNewsTab, type BoardKind, type BoardList, type BoardRole, type BoardVote } from "@prymoris/shared";

/** The texts of the windows of the dev board and the news board (see Dev board and News board in docs/DESIGN.md). */

const MINUTE = 60_000;
const UNITS: readonly [string, number][] = [
  ["year", 365 * 24 * 60 * MINUTE],
  ["month", 30 * 24 * 60 * MINUTE],
  ["day", 24 * 60 * MINUTE],
  ["hour", 60 * MINUTE],
  ["minute", MINUTE],
];

/** How long ago something was written: "3 hours ago". */
export function ageText(age: number): string {
  for (const [unit, ms] of UNITS) {
    const n = Math.floor(age / ms);
    if (n > 0) return `${n} ${unit}${n === 1 ? "" : "s"} ago`;
  }
  return "just now";
}

/** A score that fits between the arrows: 950, 12.3k, -1k. */
export function scoreText(score: number): string {
  if (Math.abs(score) < 1000) return String(score);
  return `${Math.trunc(score / 100) / 10}k`;
}

export function commentsText(comments: number): string {
  return `${comments} comment${comments === 1 ? "" : "s"}`;
}

/** When a post came into the game: "Implemented 2 days ago". */
export function implementedText(age: number): string {
  return `Implemented ${ageText(age)}`;
}

/** The list without posts. */
export function emptyText(tab: BoardList): string {
  if (tab === "implemented") return "Nothing is implemented yet.";
  if (tab === "announcements") return "No news yet.";
  if (tab === "patchNotes") return "No patch notes yet: they come with the next update.";
  return tab === "dev" ? "The developers did not post anything yet." : "Nothing here yet. Be the first to post.";
}

/** The vote after a click on an arrow: the arrow that is on already makes it neutral. */
export function voteAfterClick(current: BoardVote, arrow: 1 | -1): BoardVote {
  return current === arrow ? 0 : arrow;
}

/** What this player can do here, above the list. */
export function roleText(role: BoardRole, votes: number, tab: BoardList): string {
  if (isNewsTab(tab)) return role === "guest" ? "Save your progress to comment." : "";
  if (tab === "implemented" && role !== "guest") return "In the game now: you can only comment.";
  return role === "guest" ? "Save your progress to vote and write." : `Your vote counts for ${votes}, your total level.`;
}

export function canPost(role: BoardRole, tab: BoardList): boolean {
  if (tab === "implemented" || tab === "patchNotes") return false; // posts come there from elsewhere
  return role === "dev" || (role === "player" && tab === "community");
}

/** The title of a board's window, and the names of its tabs. */
export const BOARD_TITLES: Record<BoardKind, string> = { dev: "Dev board", news: "News board" };
export const LIST_NAMES: Record<BoardList, string> = {
  dev: "Dev",
  community: "Community",
  implemented: "Implemented",
  announcements: "Announcements",
  patchNotes: "Patch notes",
};
