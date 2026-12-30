import { isElement, type Element } from "./elements";
import { isGuestName } from "./names";

/** The global chat (see Interface in docs/DESIGN.md). */

/** A message is at most this many characters (after trimming); longer ones are cut off. */
export const CHAT_MAX_LENGTH = 120;
/** A player can send at most one message per this many ms. */
export const CHAT_INTERVAL_MS = 1000;
/** This many lines are saved, sent to a player that joins, and can be read back. */
export const CHAT_HISTORY = 100;
export const CHAT_TOO_FAST = "You are sending messages too fast.";

/** One line of the chat: a message of a player, or the news that a player joined, left the game or died. `at`: when (ms since 1970); lines from before the chat had times have none. */
export type ChatLine = (
  | { kind: "player"; senderId: string; name: string; element: Element; text: string }
  | { kind: "system"; text: string }
) & { at?: number };

/** A moment that a Date can hold. */
function isTime(value: unknown): boolean {
  return typeof value === "number" && !Number.isNaN(new Date(value).getTime());
}

/** Is this a valid line (e.g. one read from the database)? */
export function isChatLine(value: unknown): value is ChatLine {
  if (typeof value !== "object" || value === null) return false;
  const line = value as Record<string, unknown>;
  if (typeof line.text !== "string") return false;
  if (line.at !== undefined && !isTime(line.at)) return false;
  return line.kind === "system" || (line.kind === "player" && typeof line.senderId === "string" && typeof line.name === "string" && isElement(line.element));
}

/**
 * The kinds of news in the chat, that a player can turn off: a player with an account, or a guest (it has a guest name),
 * joined or left; somebody died.
 */
export type ChatNewsKind = "player" | "guest" | "death";

/** Which news a line is; null for a message. */
export function chatNewsKind(line: ChatLine): ChatNewsKind | null {
  if (line.kind !== "system") return null;
  if (line.text.endsWith(DIED)) return "death";
  return isGuestName(line.text.replace(/ (joined|left) the game\.$/, "")) ? "guest" : "player";
}

const DIED = " died.";
/** The news that a player died. */
export function deathLine(name: string): ChatLine {
  return { kind: "system", text: `${name}${DIED}` };
}

/** The text of a message as the server takes it: trimmed and cut off at CHAT_MAX_LENGTH; empty when nothing is left. */
export function cleanChatText(raw: string): string {
  return raw.trim().slice(0, CHAT_MAX_LENGTH).trimEnd();
}
