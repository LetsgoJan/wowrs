import { describe, it, expect } from "vitest";
import { ELEMENTS } from "@wowrs/shared";
import { ELEMENT_BAR_RADIUS, XP_BAR_HEIGHT, elementBarLayout } from "./elementBar";

describe("elementBarLayout", () => {
  const slots = elementBarLayout(1600, 900);

  it("has the 7 elements in order with keys 1 to 7", () => {
    expect(slots.map((s) => s.element)).toEqual([...ELEMENTS]);
    expect(slots.map((s) => s.key)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("is horizontally centered", () => {
    const middle = (slots[0].x + slots[6].x) / 2;
    expect(middle).toBeCloseTo(800);
  });

  it("is at the bottom, inside the screen, without overlap", () => {
    for (const s of slots) {
      expect(s.y).toBe(slots[0].y);
      expect(s.y + ELEMENT_BAR_RADIUS).toBeLessThan(900);
      expect(s.y).toBeGreaterThan(900 - 2 * ELEMENT_BAR_RADIUS - 40);
    }
    for (let i = 1; i < slots.length; i++) {
      expect(slots[i].x - slots[i - 1].x).toBeGreaterThan(2 * ELEMENT_BAR_RADIUS);
    }
  });

  it("has room for the level and XP bar below each ball, inside the screen", () => {
    for (const s of slots) {
      expect(s.levelY).toBeGreaterThan(s.y + ELEMENT_BAR_RADIUS);
      expect(s.xpBarY).toBeGreaterThan(s.levelY);
      expect(s.xpBarY + XP_BAR_HEIGHT).toBeLessThan(900);
    }
  });
});
