import { describe, it, expect } from "vitest";
import { isFirstStart, rememberStart } from "./firstStart";

describe("the first start", () => {
  it("is only the first one, until the i was clicked", () => {
    const saved = new Map<string, string>();
    const storage = () => ({ getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => void saved.set(key, value) });
    expect([isFirstStart(storage), isFirstStart(storage)]).toEqual([true, true]);
    rememberStart(storage);
    expect(isFirstStart(storage)).toBe(false);
  });

  it("is never there when the browser blocks storage, or it would come back on every visit", () => {
    const blocked = () => {
      throw new Error("blocked");
    };
    expect(isFirstStart(blocked)).toBe(false);
    expect(() => rememberStart(blocked)).not.toThrow();
  });
});
