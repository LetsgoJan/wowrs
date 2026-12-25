import { CHAT_INTERVAL_MS, CHAT_MAX_LENGTH, cleanChatText } from "./chat";

/**
 * Friends (see Friends in docs/DESIGN.md): a request has to be accepted first; friends can send each
 * other messages, also when the other is not online. The server decides everything.
 */

/** A player has at most this many friends. */
export const MAX_FRIENDS = 100;
/** A message to a friend is at most this many characters, like a chat message. */
export const FRIEND_MESSAGE_MAX = CHAT_MAX_LENGTH;
/** A player can send at most one message to friends per this many ms, like in the chat. */
export const FRIEND_MESSAGE_INTERVAL_MS = CHAT_INTERVAL_MS;
/** This many messages are kept per two friends: the last ones. */
export const FRIEND_MESSAGES_KEPT = 100;
/** A name typed in the friends window is at most this long (longer is never a name). */
const NAME_MAX = 40;

/** The text of a message as the server takes it: trimmed and cut off; empty when nothing is left. */
export function cleanFriendMessage(raw: string): string {
  return cleanChatText(raw);
}

/** A friend in the list. */
export interface FriendRow {
  name: string;
  online: boolean;
  /** Messages of this friend that were not read yet. */
  unread: number;
}

/** A message between two friends. */
export interface FriendMessage {
  /** Written by the player who gets it, or by the friend. */
  mine: boolean;
  text: string;
  /** How long ago it was written (ms). */
  age: number;
}

export type FriendRequest =
  /** Ask a player by name to become friends. */
  | { type: "friendInvite"; name: string }
  /** Answer a request from this player. */
  | { type: "friendAccept"; name: string }
  | { type: "friendDecline"; name: string }
  /** Take back the own request to this player. */
  | { type: "friendCancel"; name: string }
  /** Stop being friends. */
  | { type: "friendRemove"; name: string }
  /** Look at the messages with this friend (they count as read from then on). */
  | { type: "friendOpen"; name: string }
  /** The messages are not looked at any more. */
  | { type: "friendClose" }
  | { type: "friendSend"; name: string; text: string }
  /** Look (true) or stop looking (false) at the players that are online now, in the All tab. */
  | { type: "friendOnline"; watch: boolean };

export type FriendReply =
  /** The friends, and the requests to and from this player. Sent when joining and whenever it changes. */
  | { type: "friends"; friends: FriendRow[]; incoming: string[]; outgoing: string[] }
  /** The messages with a friend, the oldest first. */
  | { type: "friendMessages"; name: string; messages: FriendMessage[] }
  /** Why something could not be done. */
  | { type: "friendError"; text: string }
  /** The other players that are online now, by name. Sent while the player looks at them, whenever it changes. */
  | { type: "friendsOnline"; names: string[] };

export function isFriendRequest(msg: { type: string }): msg is FriendRequest {
  return msg.type.startsWith("friend");
}

export function isFriendReply(msg: { type: string }): msg is FriendReply {
  return msg.type === "friends" || msg.type === "friendMessages" || msg.type === "friendError" || msg.type === "friendsOnline";
}

export const isName = (value: unknown): value is string => typeof value === "string" && value.length <= NAME_MAX;

/** Reads a message about friends from a client; null when it is not (a right) one. */
export function parseFriendRequest(msg: Record<string, unknown>): FriendRequest | null {
  const { name, text } = msg;
  switch (msg.type) {
    case "friendInvite":
    case "friendAccept":
    case "friendDecline":
    case "friendCancel":
    case "friendRemove":
    case "friendOpen":
      return isName(name) ? { type: msg.type, name } : null;
    case "friendClose":
      return { type: "friendClose" };
    case "friendSend":
      return isName(name) && typeof text === "string" ? { type: "friendSend", name, text } : null;
    case "friendOnline":
      return typeof msg.watch === "boolean" ? { type: "friendOnline", watch: msg.watch } : null;
    default:
      return null;
  }
}

/** The number on the friends button: unread messages and requests waiting for an answer. */
export function friendNews(msg: { friends: readonly FriendRow[]; incoming: readonly string[] }): number {
  return msg.friends.reduce((sum, f) => sum + f.unread, 0) + msg.incoming.length;
}
