import { describe, it, expect } from "vitest";
import { CHAT_HISTORY, ELEMENT_COLORS, type ChatLine } from "@wowrs/shared";
import { CHAT_HEADER_HEIGHT, CHAT_ROWS, ChatBox, chatLayout, chatRows, chatTarget, headerText, wheelRows } from "./chatBox";

const measure = (s: string) => s.length * 10; // 10 pixels per character

const system = (text: string): ChatLine => ({ kind: "system", text });
const message = (text: string): ChatLine => ({ kind: "player", senderId: "a", name: "Bob", element: "fire", text });

function fakeStorage() {
  const values = new Map<string, string>();
  return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => void values.set(key, value) };
}

/** A chat box with `count` lines "line 0", "line 1", ... */
function filled(count: number, storage = fakeStorage()) {
  const chat = new ChatBox(() => storage);
  chat.history(Array.from({ length: count }, (_, i) => system(`line ${i}`)));
  const texts = (width = 1000) => chat.view(width, measure).rows.map((r) => r.text);
  texts(); // drawn once
  return { chat, storage, texts };
}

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
    expect(lines.flatMap((line) => chatRows(line, 1000, measure))).toEqual([
      { text: "Alice joined the game.", color: "#ffd54f" },
      { name: { text: "Alice:", color: ELEMENT_COLORS.water }, text: " hi all", color: "#ffffff" },
    ]);
  });

  it("wraps long messages and shows the last 8 rows", () => {
    const rows = chatRows(message("one two three four five six"), 100, measure); // 10 characters per row
    expect(rows[0].name?.text).toBe("Bob:");
    expect(rows.length).toBeGreaterThan(2);
    const { texts } = filled(12);
    expect(texts()).toHaveLength(CHAT_ROWS);
    expect(texts().at(-1)).toBe("line 11");
  });

  it("scrolls back to the oldest of the last 100 lines, and down to the newest", () => {
    const { chat, texts } = filled(130);
    chat.scroll(3);
    expect(texts().at(-1)).toBe("line 126");
    chat.scroll(1000);
    expect(texts()[0]).toBe(`line ${130 - CHAT_HISTORY}`);
    expect(texts()).toHaveLength(CHAT_ROWS);
    expect(chat.view(1000, measure)).toMatchObject({ above: 0, below: CHAT_HISTORY - CHAT_ROWS });
    chat.scroll(-1000);
    expect(texts().at(-1)).toBe("line 129");
  });

  it("a new line does not move a player who is reading back, but is shown at the bottom", () => {
    const { chat, texts } = filled(50);
    chat.scroll(10);
    const before = texts();
    chat.add(message("hello"));
    expect(texts()).toEqual(before);
    chat.toNewest();
    expect(texts().at(-1)).toBe(" hello");
    chat.add(system("newer"));
    expect(texts().at(-1)).toBe("newer");
  });

  it("reading back also stays in place when the oldest lines go; only at the very top they move", () => {
    const { chat, texts } = filled(CHAT_HISTORY);
    chat.scroll(50);
    const before = texts();
    for (let i = 0; i < 20; i++) chat.add(system(`new ${i}`));
    expect(texts()).toEqual(before);
    for (let i = 20; i < 90; i++) chat.add(system(`new ${i}`));
    expect(texts()[0]).toBe("line 90");
  });

  it("keeps showing the same line when the box gets another width", () => {
    const { chat, texts } = filled(50);
    chat.scroll(10);
    expect(texts().at(-1)).toBe("line 39");
    expect(texts(40).slice(-2)).toEqual(["38", "line"]); // the line wraps now; its first row stays the bottom one
  });

  it("does not scroll with fewer lines than fit", () => {
    const { chat, texts } = filled(3);
    chat.scroll(5);
    expect(texts()).toEqual(["line 0", "line 1", "line 2"]);
    chat.add(system("line 3"));
    expect(texts().at(-1)).toBe("line 3");
  });

  it("collapsed it counts the new messages of players, not the history or who joined", () => {
    const { chat } = filled(0);
    chat.add(message("seen"));
    chat.setCollapsed(true);
    chat.history([message("old")]);
    chat.add(system("Alice joined the game."));
    chat.add(message("one"));
    chat.add(message("two"));
    expect(chat.unread).toBe(2);
    expect(headerText(chat.unread)).toBe("Chat (2 new)");
    chat.setCollapsed(false);
    expect(chat.unread).toBe(0);
    expect(headerText(0)).toBe("Chat");
  });

  it("remembers in the browser that it is collapsed, also when that is blocked for this visit", () => {
    const { chat, storage } = filled(0);
    expect(chat.collapsed).toBe(false);
    chat.setCollapsed(true);
    expect(new ChatBox(() => storage).collapsed).toBe(true);
    chat.setCollapsed(false);
    expect(new ChatBox(() => storage).collapsed).toBe(false);
    const blocked = new ChatBox(() => {
      throw new Error("blocked");
    });
    blocked.setCollapsed(true);
    expect(blocked.collapsed).toBe(true);
  });

  it("the bar is on top of the rows; collapsed only the bar is left, at the bottom", () => {
    const { chat } = filled(20);
    const bottom = 1068;
    const top = bottom - CHAT_HEADER_HEIGHT - 16 - CHAT_ROWS * 18;
    const at = (y: number, x = 100) => chatTarget(1920, 1080, chat, false, x, y);
    expect([at(top - 1), at(top), at(top + CHAT_HEADER_HEIGHT), at(bottom - 1), at(bottom)]).toEqual([null, "header", "rows", "rows", null]);
    expect(at(top, 5)).toBe(null);
    expect(at(top, 392)).toBe(null);
    chat.setCollapsed(true);
    expect([at(top), at(bottom - CHAT_HEADER_HEIGHT - 1), at(bottom - CHAT_HEADER_HEIGHT), at(bottom - 1)]).toEqual([null, null, "header", "header"]);
  });

  it("a notch of the mouse wheel is 3 rows, turned up to scroll up", () => {
    expect(wheelRows(-100, 0)).toBeCloseTo(3);
    expect(wheelRows(100, 0)).toBeCloseTo(-3);
    expect(wheelRows(-3, 1)).toBe(3);
    expect(wheelRows(1, 2)).toBe(-CHAT_ROWS);
  });
});
