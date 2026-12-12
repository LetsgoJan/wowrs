import { describe, it, expect } from "vitest";
import { ELEMENTS } from "@wowrs/shared";
import { ELEMENT_BAR_RADIUS, RECALL_RADIUS, SPELL_PARTS, XP_BAR_HEIGHT, elementBarLayout, recallSpellPosition, spellLocked } from "./elementBar";

describe("the recall spell", () => {
  it("is small, right of the last elemental spell without touching it", () => {
    const last = elementBarLayout(1600, 900)[6];
    const recall = recallSpellPosition(1600, 900);
    expect(recall.y).toBe(last.y);
    expect(recall.x - RECALL_RADIUS).toBeGreaterThan(last.x + ELEMENT_BAR_RADIUS);
    expect(RECALL_RADIUS).toBeLessThan(ELEMENT_BAR_RADIUS / 2);
  });
});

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

describe("spell parts", () => {
  it("fit inside the ball: the symbol on top, then the lock, then the key number", () => {
    const { symbol, lock, key } = SPELL_PARTS;
    expect(Math.abs(symbol.dy) + symbol.radius).toBeLessThan(ELEMENT_BAR_RADIUS);
    expect(symbol.dy + symbol.radius).toBeLessThan(lock.dy - lock.height / 2 + 2 - lock.shackle);
    expect(lock.dy - lock.height / 2 + 2 + lock.height).toBeLessThan(key.dy - key.size / 2);
    expect(Math.hypot(key.size / 2, key.dy + key.size / 2)).toBeLessThan(ELEMENT_BAR_RADIUS);
  });
});

describe("spellLocked", () => {
  it("is true for spells the player cannot switch to", () => {
    expect(spellLocked("fire", ["water"])).toBe(true);
    expect(spellLocked("water", ["water"])).toBe(false);
    expect(spellLocked("fire", [])).toBe(true);
  });

  it("is false without a player", () => {
    expect(spellLocked("fire", null)).toBe(false);
  });
});
