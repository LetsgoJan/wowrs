import { describe, it, expect } from "vitest";
import { CHAT_MAX_LENGTH, cleanChatText, joinLeaveKind } from "./chat";

describe("chat text", () => {
  it("is trimmed and cut off at the maximum length", () => {
    expect(cleanChatText("  hello  ")).toBe("hello");
    expect(cleanChatText("   ")).toBe("");
    expect(cleanChatText("a".repeat(200))).toHaveLength(CHAT_MAX_LENGTH);
    expect(cleanChatText("  " + "b".repeat(CHAT_MAX_LENGTH) + "c")).toBe("b".repeat(CHAT_MAX_LENGTH));
  });
});

describe("joinLeaveKind", () => {
  it("tells guests from players with an account, and is null for a message", () => {
    expect(joinLeaveKind({ kind: "system", text: "Guest 4821 joined the game." })).toBe("guest");
    expect(joinLeaveKind({ kind: "system", text: "Guest 4821 left the game." })).toBe("guest");
    expect(joinLeaveKind({ kind: "system", text: "Guestbook left the game." })).toBe("player");
    expect(joinLeaveKind({ kind: "player", senderId: "a", name: "Guest 4821", element: "fire", text: "Guest 4821 left the game." })).toBeNull();
  });
});
