import { describe, expect, it } from "vitest";
import { loadChoice, saveChoice } from "./rememberedChoice";

describe("a remembered choice", () => {
  it("is the fallback until it is made, and then what was chosen", () => {
    const kept = new Map<string, string>();
    const storage = () => ({ getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) });
    expect([loadChoice(storage, "a", true), loadChoice(storage, "a", false)]).toEqual([true, false]);
    saveChoice(storage, "a", false);
    expect(loadChoice(storage, "a", true)).toBe(false);
    saveChoice(storage, "a", true);
    expect(loadChoice(storage, "a", false)).toBe(true);
  });

  it("is the fallback when the browser blocks storage", () => {
    const blocked = () => {
      throw new Error("blocked");
    };
    expect(loadChoice(blocked, "a", true)).toBe(true);
    expect(() => saveChoice(blocked, "a", false)).not.toThrow();
  });
});
