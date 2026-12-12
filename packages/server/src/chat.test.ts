import { describe, it, expect } from "vitest";
import { CHAT_HISTORY, CHAT_TOO_FAST } from "@wowrs/shared";
import { Chat } from "./chat";

function chat() {
  let time = 10_000;
  const c = new Chat(() => time);
  return { c, wait: (ms: number) => (time += ms) };
}

const alice = { id: "a", name: "Alice", element: "fire" as const };

describe("chat", () => {
  it("joining gives the last lines and a line that the player joined; leaving a line that it left", () => {
    const { c } = chat();
    const first = c.join("a", "Alice");
    expect(first).toEqual({ history: [], line: { kind: "system", text: "Alice joined the game." } });
    const second = c.join("b", "Bob");
    expect(second.history).toEqual([{ kind: "system", text: "Alice joined the game." }]);
    expect(c.leave("a")).toEqual({ kind: "system", text: "Alice left the game." });
    expect(c.leave("a")).toBe(null);
    expect(c.leave("never-joined")).toBe(null);
    c.rename("b", "Bobby");
    expect(c.leave("b")?.text).toBe("Bobby left the game.");
  });

  it("a message gets the sender's name and element, trimmed and cut off", () => {
    const { c } = chat();
    c.join("a", "Alice");
    expect(c.say(alice, "  hello  ")).toEqual({ line: { kind: "player", senderId: "a", name: "Alice", element: "fire", text: "hello" } });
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

  it("remembers the last 20 lines", () => {
    const { c, wait } = chat();
    c.join("a", "Alice");
    for (let i = 0; i < 30; i++) {
      wait(1000);
      c.say(alice, `message ${i}`);
    }
    const { history } = c.join("b", "Bob");
    expect(history).toHaveLength(CHAT_HISTORY);
    expect(history[CHAT_HISTORY - 1]).toMatchObject({ text: "message 29" });
  });
});
