import { afterEach, describe, it, expect, vi } from "vitest";
import { digitOf, isTypingTarget, listenToKeyboard, type InputHandlers } from "./input";
import { KeyBindings } from "./keyBindings";

describe("typing in a text field", () => {
  it("keys going to an input, textarea or button are not for the game", () => {
    expect(isTypingTarget({ tagName: "BUTTON" })).toBe(true);
    expect(isTypingTarget({ tagName: "INPUT" })).toBe(true);
    expect(isTypingTarget({ tagName: "TEXTAREA" })).toBe(true);
    expect(isTypingTarget({ tagName: "CANVAS" })).toBe(false);
    expect(isTypingTarget({ tagName: "BODY" })).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
  });
});

describe("the digits", () => {
  it("are on the keyboard and on the number pad", () => {
    expect([digitOf("Digit3"), digitOf("Numpad0"), digitOf("KeyA"), digitOf("NumpadAdd")]).toEqual([3, 0, null, null]);
  });
});

describe("the keyboard", () => {
  /** Listens with a fake window; returns what was called and how to press keys. */
  function keyboard(answers = false) {
    const listeners: Record<string, (e: object) => void> = {};
    vi.stubGlobal("window", { addEventListener: (type: string, f: (e: object) => void) => void (listeners[type] = f) });
    const calls: string[] = [];
    const handlers = new Proxy({}, {
      get: (_, name: string) => (...args: unknown[]) => {
        if (name !== "onAnswer" || answers) calls.push([name, ...args.map((a) => JSON.stringify(a))].join(" "));
        return answers;
      },
    }) as InputHandlers;
    const keys = new KeyBindings(() => ({ getItem: () => null, setItem: () => {} }));
    listenToKeyboard(handlers, keys, () => true);
    const send = (type: string) => (code: string, more: object = {}) => listeners[type]({ code, target: null, preventDefault: () => {}, ...more });
    return { calls, keys, down: send("keydown"), up: send("keyup") };
  }
  afterEach(() => vi.unstubAllGlobals());

  it("Z, X and C choose the combat style, once per press; other keys can be chosen", () => {
    const { calls, keys, down } = keyboard();
    for (const code of ["KeyZ", "KeyX", "KeyC"]) down(code);
    down("KeyC", { repeat: true });
    keys.bind("melee", "KeyV");
    down("KeyZ");
    down("KeyV");
    expect(calls).toEqual(['onStyle "melee"', 'onStyle "ranged"', 'onStyle "magic"', 'onStyle "melee"']);
  });

  it("Ctrl + C is for the browser", () => {
    const { calls, down } = keyboard();
    down("KeyC", { ctrlKey: true });
    expect(calls).toEqual([]);
  });

  it("the action key is held until it is let go", () => {
    const { calls, down, up } = keyboard();
    down("KeyE");
    down("KeyE", { repeat: true });
    up("KeyE");
    expect(calls).toEqual(["onJobKey true", "onJobKey false"]);
  });

  it("a digit chooses an answer in a dialog instead of what it does", () => {
    const { calls, down } = keyboard(true);
    down("Digit2");
    expect(calls).toEqual(["onAnswer 2"]);
    const outside = keyboard();
    outside.down("Digit2");
    expect(outside.calls).toEqual(['onElement "lava"']);
  });
});
