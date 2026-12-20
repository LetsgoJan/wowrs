import type { FriendRow } from "@wowrs/shared";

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
