import { describe, it, expect } from "vitest";
import { ember, flicker, torches } from "./titleScene";

describe("the picture behind the title screen", () => {
  it("has a torch on each side, on any screen", () => {
    for (const [w, h] of [[1920, 1080], [390, 844], [800, 300]]) {
      const [left, right] = torches(w, h);
      expect(left.x - left.size * 0.7).toBeGreaterThanOrEqual(0);
      expect(right.x + right.size * 0.7).toBeLessThanOrEqual(w);
      expect(left.y).toBeLessThan(h);
    }
  });

  it("embers rise from the torches and fade in and out", () => {
    for (let i = 0; i < 20; i++) {
      for (let t = 0; t < 12_000; t += 500) {
        const e = ember(i, t);
        expect(e.alpha).toBeGreaterThanOrEqual(0);
        expect(e.alpha).toBeLessThanOrEqual(1);
        expect(e.y).toBeGreaterThanOrEqual(0);
        expect(e.y).toBeLessThanOrEqual(0.66);
        expect(e.x).toBeGreaterThan(0);
        expect(e.x).toBeLessThan(1);
      }
    }
  });

  it("flames flicker a little around their size", () => {
    for (let t = 0; t < 3000; t += 17) expect(Math.abs(flicker(1, t) - 1)).toBeLessThanOrEqual(0.2001);
  });
});
