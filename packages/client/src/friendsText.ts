import type { FriendRow } from "@prymoris/shared";

/** What the friends window shows; the parts that do not need the page, so they can be tested. */

/** The number on a badge: nothing for 0, at most "99+". */
export function badgeText(news: number): string {
  if (news <= 0) return "";
  return news > 99 ? "99+" : String(news);
}

/** Friends that are online first, each group by name. */
export function sortedFriends(friends: readonly FriendRow[]): FriendRow[] {
  return [...friends].sort((a, b) => Number(b.online) - Number(a.online) || a.name.localeCompare(b.name));
}

/** Did something new come in (a message or a request)? Not on the first list after joining. */
export function newsArrived(before: number | null, after: number): boolean {
  return before !== null && after > before;
}

/** "Alice: hi" or "You: hi". */
export function messageAuthor(mine: boolean, friend: string): string {
  return mine ? "You" : friend;
}

/**
 * What the All tab says after a player online: "Friend", "Asked" (the own request waits), "Asked you" (its request
 * waits), or "" when they have nothing to do with each other (then it can be added).
 */
export function onlineStatus(name: string, list: { friends: readonly FriendRow[]; incoming: readonly string[]; outgoing: readonly string[] } | null): string {
  if (!list) return "";
  if (list.friends.some((f) => f.name === name)) return "Friend";
  if (list.outgoing.includes(name)) return "Asked";
  if (list.incoming.includes(name)) return "Asked you";
  return "";
}
