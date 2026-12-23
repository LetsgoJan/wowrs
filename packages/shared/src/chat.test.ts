import { describe, it, expect } from "vitest";
import { CHAT_MAX_LENGTH, chatNewsKind, cleanChatText, deathLine } from "./chat";

describe("chat text", () => {
  it("is trimmed and cut off at the maximum length", () => {
    expect(cleanChatText("  hello  ")).toBe("hello");
    expect(cleanChatText("   ")).toBe("");
    expect(cleanChatText("a".repeat(200))).toHaveLength(CHAT_MAX_LENGTH);
    expect(cleanChatText("  " + "b".repeat(CHAT_MAX_LENGTH) + "c")).toBe("b".repeat(CHAT_MAX_LENGTH));
  });
});

describe("chatNewsKind", () => {
  it("tells guests from players with an account, and is null for a message", () => {
    expect(chatNewsKind({ kind: "system", text: "Guest 4821 joined the game." })).toBe("guest");
    expect(chatNewsKind({ kind: "system", text: "Guest 4821 left the game." })).toBe("guest");
    expect(chatNewsKind({ kind: "system", text: "Guestbook left the game." })).toBe("player");
    expect(chatNewsKind({ kind: "player", senderId: "a", name: "Guest 4821", element: "fire", text: "Guest 4821 left the game." })).toBeNull();
  });

  it("knows that somebody died, a guest or not, but not from what a player writes", () => {
    expect([chatNewsKind(deathLine("Alice")), chatNewsKind(deathLine("Guest 4821"))]).toEqual(["death", "death"]);
    expect(chatNewsKind({ kind: "player", senderId: "a", name: "Bob", element: "fire", text: "Alice died." })).toBeNull();
  });
});
