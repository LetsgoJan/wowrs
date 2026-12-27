import { describe, it, expect } from "vitest";
import { SPELL_ORDER } from "@prymoris/shared";
import { DEFAULT_KEYS, KEY_ACTIONS, KeyBindings, keyLabel } from "./keyBindings";

function memory(saved?: string) {
  const items = new Map<string, string>(saved === undefined ? [] : [["prymoris-keys", saved]]);
  return () => ({ getItem: (k: string) => items.get(k) ?? null, setItem: (k: string, v: string) => void items.set(k, v) });
}
const allDifferent = (keys: KeyBindings) => expect(new Set(KEY_ACTIONS.map((a) => keys.code(a))).size).toBe(KEY_ACTIONS.length);

describe("the keys", () => {
  it("start with the defaults: Z, X and C for the combat styles", () => {
    const keys = new KeyBindings(memory());
    expect(["KeyZ", "KeyX", "KeyC", "Digit1", "KeyE"].map((c) => keys.actionFor(c))).toEqual(["melee", "ranged", "magic", "earth", "action"]);
    expect(keys.actionFor("KeyP")).toBeNull();
    allDifferent(keys);
    for (const a of KEY_ACTIONS) expect(keyLabel(DEFAULT_KEYS[a])).not.toBeNull();
  });

  it("1 to 7 are the spells from left to right", () => {
    expect(SPELL_ORDER.map((e) => DEFAULT_KEYS[e])).toEqual([1, 2, 3, 4, 5, 6, 7].map((n) => `Digit${n}`));
  });

  it("the arrows always walk, and the number pad is the same as the other keys", () => {
    const keys = new KeyBindings(memory());
    keys.bind("up", "KeyP");
    expect([keys.actionFor("KeyP"), keys.actionFor("ArrowUp"), keys.actionFor("KeyW")]).toEqual(["up", "up", null]);
    expect(["Numpad2", "NumpadEnter", "NumpadAdd"].map((c) => keys.actionFor(c))).toEqual(["air", "chat", "debugLevelUp"]);
  });

  it("two actions swap when the key was in use", () => {
    const keys = new KeyBindings(memory());
    expect(keys.bind("melee", "KeyE")).toBe(true);
    expect([keys.label("melee"), keys.label("action")]).toEqual(["E", "Z"]);
    keys.bind("melee", "KeyE");
    expect([keys.label("melee"), keys.label("action")]).toEqual(["E", "Z"]);
    allDifferent(keys);
  });

  it("some keys cannot be chosen", () => {
    const keys = new KeyBindings(memory());
    for (const code of ["Escape", "ShiftLeft", "ControlLeft", "F5", "ArrowUp", ""]) expect(keys.bind("melee", code)).toBe(false);
    expect(keys.code("melee")).toBe("KeyZ");
  });

  it("are remembered until they are reset", () => {
    const storage = memory();
    new KeyBindings(storage).bind("recall", "KeyH");
    const later = new KeyBindings(storage);
    expect(later.code("recall")).toBe("KeyH");
    later.reset();
    expect(new KeyBindings(storage).code("recall")).toBe("KeyB");
  });

  it("never miss a key or have one twice, whatever was saved", () => {
    for (const saved of ["{", "null", "[]", "3", '{"melee":"KeyE"}', '{"melee":"KeyE","ranged":"KeyE","magic":5,"up":"Escape","x":"KeyK"}']) {
      const keys = new KeyBindings(memory(saved));
      for (const a of KEY_ACTIONS) expect(keyLabel(keys.code(a))).not.toBeNull();
      allDifferent(keys);
    }
    expect(new KeyBindings(memory('{"melee":"KeyE"}')).code("melee")).toBe("KeyE");
  });

  it("work without storage, only for this visit", () => {
    const keys = new KeyBindings(() => {
      throw new Error("blocked");
    });
    keys.bind("melee", "KeyV");
    expect(keys.label("melee")).toBe("V");
  });

  it("fill in the names of the keys in a text, and tell when they change", () => {
    const keys = new KeyBindings(memory());
    let changes = 0;
    keys.onChange(() => changes++);
    expect(keys.text("Press {action} to talk, {teleport} {unknown} {toString}")).toBe("Press E to talk, T {unknown} {toString}");
    keys.bind("action", "Space");
    expect(keys.text("{action}")).toBe("Space");
    keys.setLayout(new Map([["KeyT", "y"], ["Space", " "]]));
    expect(keys.text("{action} {teleport}")).toBe("Space Y");
    expect(changes).toBe(2);
  });
});
