import { describe, it, expect } from "vitest";
import { badgeText, messageAuthor, newsArrived, onlineStatus, sortedFriends } from "./friendsText";

describe("the friends window", () => {
  it("says in the All tab who is a friend or has a request waiting", () => {
    const list = { friends: [{ name: "Ann", online: true, unread: 0 }], incoming: ["Bob"], outgoing: ["Cid"] };
    expect(["Ann", "Bob", "Cid", "Dora"].map((n) => onlineStatus(n, list))).toEqual(["Friend", "Asked you", "Asked", ""]);
    expect(onlineStatus("Ann", null)).toBe("");
  });

  it("shows a badge only with news, and at most 99+", () => {
    expect([0, 1, 99, 100].map(badgeText)).toEqual(["", "1", "99", "99+"]);
  });

  it("lists friends that are online first, each group by name", () => {
    const friends = [
      { name: "Dora", online: false, unread: 0 },
      { name: "Bob", online: true, unread: 0 },
      { name: "Ann", online: false, unread: 2 },
      { name: "Cid", online: true, unread: 0 },
    ];
    expect(sortedFriends(friends).map((f) => f.name)).toEqual(["Bob", "Cid", "Ann", "Dora"]);
  });

  it("plays a sound when news comes in, not for what was there when joining", () => {
    expect(newsArrived(null, 3)).toBe(false);
    expect(newsArrived(1, 2)).toBe(true);
    expect(newsArrived(2, 1)).toBe(false);
  });

  it("writes who wrote a message", () => {
    expect([messageAuthor(true, "Bob"), messageAuthor(false, "Bob")]).toEqual(["You", "Bob"]);
  });
});
