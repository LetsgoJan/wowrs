import type { Element } from "./elements";

/** The global chat (see Interface in docs/DESIGN.md). */

/** A message is at most this many characters (after trimming); longer ones are cut off. */
export const CHAT_MAX_LENGTH = 120;
/** A player can send at most one message per this many ms. */
export const CHAT_INTERVAL_MS = 1000;
/** The server remembers this many messages and sends them to a player that joins. */
export const CHAT_HISTORY = 20;
export const CHAT_TOO_FAST = "You are sending messages too fast.";

/** One line of the chat: a message of a player, or that a player joined or left the game. */
export type ChatLine =
  | { kind: "player"; senderId: string; name: string; element: Element; text: string }
  | { kind: "system"; text: string };

/** The text of a message as the server takes it: trimmed and cut off at CHAT_MAX_LENGTH; empty when nothing is left. */
export function cleanChatText(raw: string): string {
  return raw.trim().slice(0, CHAT_MAX_LENGTH).trimEnd();
}
