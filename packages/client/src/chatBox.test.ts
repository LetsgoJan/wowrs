import { describe, it, expect } from "vitest";
import { CHAT_HISTORY, ELEMENT_COLORS, type ChatLine } from "@prymoris/shared";
import { ChatBox, atBottom, chatLayout, chatLineParts, chatTime, headerText } from "./chatBox";
import { spellButtonsLeft } from "./elementBar";

const system = (text: string): ChatLine => ({ kind: "system", text });
const message = (text: string): ChatLine => ({ kind: "player", senderId: "a", name: "Bob", element: "fire", text });

function fakeStorage() {
  const values = new Map<string, string>();
  return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => void values.set(key, value) };
}

describe("chat box", () => {
  it("is bottom left, up to 380 wide, but never over the buttons of the combat styles and spells", () => {
    expect(chatLayout(1920, 1080)).toEqual({ left: 12, width: 380, bottom: 1068 });
    const small = chatLayout(1280, 800);
    expect(small.width).toBeLessThan(380);
    expect(small.left + small.width).toBeLessThanOrEqual(spellButtonsLeft(1280));
    expect(chatLayout(600, 800).width).toBe(220);
  });

  it("starts a player's message with its name in the color of its element; join and leave lines are yellow", () => {
    expect(chatLineParts({ kind: "system", text: "Alice joined the game." })).toEqual({ text: "Alice joined the game.", color: "#ffd54f" });
    expect(chatLineParts({ kind: "player", senderId: "a", name: "Alice", element: "water", text: "hi all" })).toEqual({
      name: { text: "Alice:", color: ELEMENT_COLORS.water },
      text: " hi all",
      color: "#ffffff",
    });
  });

  it("shows when a line came in, with the day when that was not today", () => {
    const now = new Date(2026, 11, 30, 15, 0).getTime();
    expect(chatTime(new Date(2026, 11, 30, 9, 5).getTime(), now)).toBe("09:05");
    expect(chatTime(new Date(2026, 11, 29, 23, 59).getTime(), now)).toBe("29 Dec 23:59");
  });

  it("keeps the last 100 lines and says how many went", () => {
    const chat = new ChatBox(fakeStorage);
    chat.history(Array.from({ length: CHAT_HISTORY }, (_, i) => system(`line ${i}`)));
    expect(chat.add(message("new"))).toBe(1);
    expect(chat.lines).toHaveLength(CHAT_HISTORY);
    expect(chat.lines[0]).toEqual(system("line 1"));
    expect(chat.lines.at(-1)).toEqual(message("new"));
    chat.clear();
    expect(chat.lines).toEqual([]);
    expect(chat.add(message("first"))).toBe(0);
  });

  it("collapsed it counts the new messages of players, not the history or who joined", () => {
    const chat = new ChatBox(fakeStorage);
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
    const storage = fakeStorage();
    const chat = new ChatBox(() => storage);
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

  it("hides who joined and left, apart for players and guests, and remembers that in the browser", () => {
    const storage = fakeStorage();
    const chat = new ChatBox(() => storage);
    const [alice, guest, hello] = [system("Alice joined the game."), system("Guest 4821 left the game."), message("hello")];
    chat.history([alice, guest, hello]);
    expect(chat.lines).toEqual([alice, guest, hello]);
    chat.setNews("guest", false);
    expect(chat.lines).toEqual([alice, hello]);
    chat.setNews("player", false);
    expect(chat.lines).toEqual([hello]);
    const later = new ChatBox(() => storage);
    expect([later.showsNews("player"), later.showsNews("guest")]).toEqual([false, false]);
    // They were kept.
    chat.setNews("guest", true);
    expect(chat.lines).toEqual([guest, hello]);
  });

  it("hides who died, apart from who joined and left, and remembers that", () => {
    const storage = fakeStorage();
    const chat = new ChatBox(() => storage);
    const [joined, died] = [system("Guest 4821 joined the game."), system("Guest 4821 died.")];
    chat.history([joined, died]);
    expect(chat.lines).toEqual([joined, died]);
    chat.setNews("death", false);
    expect(chat.lines).toEqual([joined]);
    expect(new ChatBox(() => storage).showsNews("death")).toBe(false);
    chat.setNews("death", true);
    chat.setNews("guest", false);
    expect(chat.lines).toEqual([died]);
  });

  it("counts only lines that showed as gone", () => {
    const chat = new ChatBox(fakeStorage);
    chat.setNews("guest", false);
    chat.history([system("Guest 1234 joined the game."), ...Array.from({ length: CHAT_HISTORY - 1 }, () => message("x"))]);
    expect(chat.add(message("new"))).toBe(0);
    expect(chat.add(message("new"))).toBe(1);
  });

  it("stays at the newest line only when it was there", () => {
    expect(atBottom(856, 1000, 144)).toBe(true);
    expect(atBottom(855, 1000, 144)).toBe(true);
    expect(atBottom(700, 1000, 144)).toBe(false);
  });
});
