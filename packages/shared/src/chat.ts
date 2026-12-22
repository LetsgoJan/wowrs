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

/** One line of the chat: a message of a player, or that a player joined or left the game. */
export type ChatLine =
  | { kind: "player"; senderId: string; name: string; element: Element; text: string }
  | { kind: "system"; text: string };

/** Is this a valid line (e.g. one read from the database)? */
export function isChatLine(value: unknown): value is ChatLine {
  if (typeof value !== "object" || value === null) return false;
  const line = value as Record<string, unknown>;
  if (typeof line.text !== "string") return false;
  return line.kind === "system" || (line.kind === "player" && typeof line.senderId === "string" && typeof line.name === "string" && isElement(line.element));
}

/** Who a line that somebody joined or left is about: a guest (it has a guest name) or a player with an account; null for a message. */
export function joinLeaveKind(line: ChatLine): "guest" | "player" | null {
  if (line.kind !== "system") return null;
  return isGuestName(line.text.replace(/ (joined|left) the game\.$/, "")) ? "guest" : "player";
}

/** The text of a message as the server takes it: trimmed and cut off at CHAT_MAX_LENGTH; empty when nothing is left. */
export function cleanChatText(raw: string): string {
  return raw.trim().slice(0, CHAT_MAX_LENGTH).trimEnd();
}
