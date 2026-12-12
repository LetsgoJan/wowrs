import { describe, it, expect } from "vitest";
import { CHAT_MAX_LENGTH, cleanChatText } from "./chat";

describe("chat text", () => {
  it("is trimmed and cut off at the maximum length", () => {
    expect(cleanChatText("  hello  ")).toBe("hello");
    expect(cleanChatText("   ")).toBe("");
    expect(cleanChatText("a".repeat(200))).toHaveLength(CHAT_MAX_LENGTH);
    expect(cleanChatText("  " + "b".repeat(CHAT_MAX_LENGTH) + "c")).toBe("b".repeat(CHAT_MAX_LENGTH));
  });
});
