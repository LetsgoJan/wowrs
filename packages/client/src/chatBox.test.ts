import { describe, it, expect } from "vitest";
import { ELEMENT_COLORS, type ChatLine } from "@wowrs/shared";
import { CHAT_ROWS, ChatLog, chatLayout, chatRows } from "./chatBox";

const measure = (s: string) => s.length * 10; // 10 pixels per character

describe("chat box", () => {
  it("is bottom left, up to 380 wide, but never over the elemental spells", () => {
    expect(chatLayout(1920, 1080)).toMatchObject({ left: 12, width: 380, bottom: 1068 });
    const small = chatLayout(1280, 800);
    expect(small.width).toBeLessThan(380);
    expect(small.left + small.width).toBeLessThanOrEqual((1280 - 772) / 2);
    expect(chatLayout(600, 800).width).toBe(220);
  });

  it("starts a player's message with its name in the color of its element; join and leave lines are yellow", () => {
    const lines: ChatLine[] = [
      { kind: "system", text: "Alice joined the game." },
      { kind: "player", senderId: "a", name: "Alice", element: "water", text: "hi all" },
    ];
    expect(chatRows(lines, 1000, measure)).toEqual([
      { text: "Alice joined the game.", color: "#ffd54f" },
      { name: { text: "Alice:", color: ELEMENT_COLORS.water }, text: " hi all", color: "#ffffff" },
    ]);
  });

  it("wraps long messages and shows only the last 8 rows", () => {
    const long: ChatLine = { kind: "player", senderId: "a", name: "Bob", element: "fire", text: "one two three four five six" };
    const rows = chatRows([long], 100, measure); // 10 characters per row
    expect(rows[0].name?.text).toBe("Bob:");
    expect(rows.length).toBeGreaterThan(2);
    const many = Array.from({ length: 12 }, (_, i): ChatLine => ({ kind: "system", text: `line ${i}` }));
    const last = chatRows(many, 1000, measure);
    expect(last).toHaveLength(CHAT_ROWS);
    expect(last[CHAT_ROWS - 1].text).toBe("line 11");
  });

  it("the log keeps the newest lines", () => {
    const log = new ChatLog();
    log.add(Array.from({ length: 60 }, (_, i): ChatLine => ({ kind: "system", text: String(i) })));
    expect(log.lines()).toHaveLength(50);
    expect(log.lines()[49]).toEqual({ kind: "system", text: "59" });
    log.clear();
    expect(log.lines()).toEqual([]);
  });
});
