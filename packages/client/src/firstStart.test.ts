import { describe, it, expect } from "vitest";
import { guidePlacement, isFirstStart, rememberStart } from "./firstStart";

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

  it("puts the arrow right below the middle of the i, wherever it is, and keeps the text on the screen", () => {
    // The i 52 pixels wide from x 500, its bottom at y 64: the arrow (120 wide) is centered on x 526.
    const { arrow, text } = guidePlacement({ left: 500, bottom: 64, width: 52 }, 1000, 800);
    expect(arrow).toEqual({ left: 466, top: 66 });
    expect(text).toEqual({ left: 526 - 95, top: 66 + 170 + 26 });
    // Close to the right edge the text moves left, the arrow stays on the i.
    const edge = guidePlacement({ left: 930, bottom: 64, width: 52 }, 1000, 800);
    expect(edge.arrow.left).toBe(956 - 60);
    expect(edge.text.left).toBe(1000 - 8 - 190);
  });

  it("puts the text next to the arrow on a low screen", () => {
    const { arrow, text } = guidePlacement({ left: 300, bottom: 56, width: 44 }, 667, 330);
    expect(arrow).toEqual({ left: 262, top: 58 });
    expect(text.left + 190).toBeLessThan(arrow.left);
    expect(text.top + 97).toBeLessThan(330);
    // Without room on its left: on its right.
    expect(guidePlacement({ left: 150, bottom: 56, width: 44 }, 667, 330).text.left).toBeGreaterThan(112 + 120);
  });
});
