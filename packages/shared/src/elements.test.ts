import { describe, it, expect } from "vitest";
import {
  ELEMENTS,
  ELEMENT_COLORS,
  elementForKey,
  elementDamageMultiplier,
  elementMatchups,
} from "./index";

describe("elements", () => {
  it("has 7 elements, each with a color", () => {
    expect(ELEMENTS).toHaveLength(7);
    for (const e of ELEMENTS) expect(ELEMENT_COLORS[e]).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it("maps keys 1 to 7 to the elements", () => {
    expect(elementForKey("1")).toBe("fire");
    expect(elementForKey("7")).toBe("steam");
    expect(elementForKey("0")).toBeNull();
    expect(elementForKey("8")).toBeNull();
    expect(elementForKey("w")).toBeNull();
  });
});

describe("elemental damage bonus", () => {
  it.each([
    ["fire", "ice", "earth", "steam"],
    ["ice", "earth", "steam", "lava"],
    ["earth", "steam", "lava", "nature"],
    ["steam", "lava", "nature", "water"],
    ["lava", "nature", "water", "fire"],
    ["nature", "water", "fire", "ice"],
    ["water", "fire", "ice", "earth"],
  ] as const)("%s: +50%% vs %s, +25%% vs %s and %s, +0%% vs the rest", (attacker, strong, good1, good2) => {
    for (const defender of ELEMENTS) {
      const expected = defender === strong ? 1.5 : defender === good1 || defender === good2 ? 1.25 : 1;
      expect(elementDamageMultiplier(attacker, defender)).toBe(expected);
    }
  });

  it("gives no bonus against the same element", () => {
    for (const e of ELEMENTS) expect(elementDamageMultiplier(e, e)).toBe(1);
  });
});

describe("elementMatchups", () => {
  it("lists strengths and weaknesses of fire", () => {
    expect(elementMatchups("fire")).toEqual({
      strongAgainst: { plus50: ["ice"], plus25: ["earth", "steam"] },
      weakAgainst: { plus50: ["water"], plus25: ["lava", "nature"] },
    });
  });

  it("gives every element one strong and two good opponents, and the same number against it", () => {
    for (const element of ELEMENTS) {
      const { strongAgainst: s, weakAgainst: w } = elementMatchups(element);
      expect([element, s.plus50.length, s.plus25.length, w.plus50.length, w.plus25.length]).toEqual([element, 1, 2, 1, 2]);
      // Together with itself that is every element, once.
      expect(new Set([element, ...s.plus50, ...s.plus25, ...w.plus50, ...w.plus25]).size).toBe(ELEMENTS.length);
    }
  });

  it("matches the damage multipliers for every element", () => {
    for (const element of ELEMENTS) {
      const m = elementMatchups(element);
      for (const other of ELEMENTS) {
        const dealt = elementDamageMultiplier(element, other);
        expect(m.strongAgainst.plus50.includes(other)).toBe(dealt === 1.5);
        expect(m.strongAgainst.plus25.includes(other)).toBe(dealt === 1.25);
        const taken = elementDamageMultiplier(other, element);
        expect(m.weakAgainst.plus50.includes(other)).toBe(taken === 1.5);
        expect(m.weakAgainst.plus25.includes(other)).toBe(taken === 1.25);
      }
    }
  });
});
