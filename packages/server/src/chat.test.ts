import { describe, it, expect, vi } from "vitest";
import { CHAT_HISTORY, CHAT_TOO_FAST, type ChatLine } from "@prymoris/shared";
import { Chat } from "./chat";
import type { ChatStore } from "./chatStore";

const emptyStore: ChatStore = { load: () => [], add: () => {} };

function chat(store = emptyStore) {
  let time = 10_000;
  const c = new Chat(store, () => time);
  return { c, wait: (ms: number) => (time += ms) };
}

const alice = { id: "a", name: "Alice", element: "fire" as const };

describe("chat", () => {
  it("joining gives the last lines and a line that the player joined; leaving a line that it left", () => {
    const { c } = chat();
    const first = c.join("a", "Alice");
    expect(first).toEqual({ history: [], line: { kind: "system", text: "Alice joined the game.", at: 10_000 } });
    const second = c.join("b", "Bob");
    expect(second.history).toEqual([{ kind: "system", text: "Alice joined the game.", at: 10_000 }]);
    expect(c.leave("a")).toEqual({ kind: "system", text: "Alice left the game.", at: 10_000 });
    expect(c.leave("a")).toBe(null);
    expect(c.leave("never-joined")).toBe(null);
    c.rename("b", "Bobby");
    expect(c.leave("b")?.text).toBe("Bobby left the game.");
  });

  it("tells that a player died, and saves it like the other lines", () => {
    const { c } = chat();
    c.join("a", "Alice");
    const line = { kind: "system", text: "Alice died.", at: 10_000 };
    expect(c.died("a")).toEqual(line);
    expect(c.died("never-joined")).toBeNull();
    expect(c.join("b", "Bob").history).toContainEqual(line);
  });

  it("a message gets the sender's name and element, trimmed and cut off", () => {
    const { c } = chat();
    c.join("a", "Alice");
    expect(c.say(alice, "  hello  ")).toEqual({ line: { kind: "player", senderId: "a", name: "Alice", element: "fire", text: "hello", at: 10_000 } });
    expect(c.say(alice, "x".repeat(300)).line).toBeUndefined(); // too fast; see below
  });

  it("empty messages and senders that are not in the game send nothing", () => {
    const { c } = chat();
    expect(c.say(alice, "hi")).toEqual({});
    c.join("a", "Alice");
    expect(c.say(alice, "   ")).toEqual({});
  });

  it("at most one message per second; sending faster gives a notice and sends nothing", () => {
    const { c, wait } = chat();
    c.join("a", "Alice");
    expect(c.say(alice, "one").line).toBeDefined();
    wait(999);
    expect(c.say(alice, "two")).toEqual({ notice: CHAT_TOO_FAST });
    wait(1);
    expect(c.say(alice, "three").line).toBeDefined();
  });

  it("remembers the last 100 lines", () => {
    const { c, wait } = chat();
    c.join("a", "Alice");
    for (let i = 0; i < 130; i++) {
      wait(1000);
      c.say(alice, `message ${i}`);
    }
    const { history } = c.join("b", "Bob");
    expect(history).toHaveLength(CHAT_HISTORY);
    expect(history[CHAT_HISTORY - 1]).toMatchObject({ text: "message 129" });
  });

  it("starts with the saved lines and saves every new one; when that fails the chat goes on", () => {
    const old: ChatLine = { kind: "system", text: "Old left the game." };
    const saved: ChatLine[] = [];
    const { c } = chat({ load: () => [old], add: (line) => void saved.push(line) });
    const { history, line } = c.join("a", "Alice");
    expect(history).toEqual([old]);
    expect(saved).toEqual([line]);

    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const broken = chat({
      load: () => [],
      add: () => {
        throw new Error("disk full");
      },
    }).c;
    broken.join("a", "Alice");
    expect(broken.say(alice, "hi").line).toBeDefined();
    expect(log).toHaveBeenCalledTimes(2);
    log.mockRestore();
  });
});
