import { describe, it, expect } from "vitest";
import { KEY_ACTIONS, KeyBindings } from "./keyBindings";
import { KEY_GROUPS, swapMessage } from "./keysTab";

describe("the tab with the keys", () => {
  it("has every action once", () => {
    expect(KEY_GROUPS.flatMap((g) => g.actions.map(([action]) => action)).sort()).toEqual([...KEY_ACTIONS].sort());
  });

  it("tells which action got the old key, but not about debug keys that the player cannot use", () => {
    const keys = new KeyBindings(() => ({ getItem: () => null, setItem: () => {} }));
    keys.bind("melee", "KeyE");
    expect(swapMessage(keys, "melee", "action", false)).toBe("Melee is now E, and Talk, work, enter is Z.");
    const standard = swapMessage(keys, "melee", null, false);
    expect(standard).toContain("Click a key");
    expect(swapMessage(keys, "melee", "melee", false)).toBe(standard);
    expect(swapMessage(keys, "melee", "debugFast", false)).toBe(standard);
    expect(swapMessage(keys, "melee", "debugFast", true)).toContain("Walk fast");
  });
});
