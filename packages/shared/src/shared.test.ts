import { describe, it, expect } from "vitest";
import {
  ELEMENTS,
  ELEMENT_COLORS,
  elementForKey,
  elementDamageMultiplier,
  elementMatchups,
  validateName,
  parseClientMessage,
  MAX_NAME_LENGTH,
  DEFAULT_PLAYER_STATS,
  NPC_TYPES,
  cloneStats,
  elementLevels,
  levelForXp,
  levelProgress,
  xpForLevel,
  MAX_LEVEL,
  perElement,
  regenPerSecond,
  totalLevel,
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

describe("names", () => {
  it("accepts a valid name and trims whitespace", () => {
    expect(validateName("  Alice  ", [])).toEqual({ ok: true, name: "Alice" });
  });

  it("rejects an empty name", () => {
    expect(validateName("   ", [])).toEqual({ ok: false, error: "empty" });
  });

  it("rejects a name that is too long", () => {
    expect(validateName("a".repeat(MAX_NAME_LENGTH), []).ok).toBe(true);
    expect(validateName("a".repeat(MAX_NAME_LENGTH + 1), [])).toEqual({ ok: false, error: "too-long" });
  });

  it("rejects a duplicate name", () => {
    expect(validateName("Alice", ["Bob", "Alice"])).toEqual({ ok: false, error: "taken" });
    expect(validateName(" Alice ", ["Alice"])).toEqual({ ok: false, error: "taken" });
  });

  it("rejects NPC names, in any capitalization", () => {
    for (const name of ["Goblin", "goblin", "GOBLIN", " Goblin "]) {
      expect(validateName(name, [])).toEqual({ ok: false, error: "forbidden" });
    }
    expect(validateName("Goblin2", []).ok).toBe(true);
  });

  it("is case-sensitive for duplicate names", () => {
    expect(validateName("alice", ["Alice"]).ok).toBe(true);
  });
});

describe("parseClientMessage", () => {
  it("parses valid messages", () => {
    expect(parseClientMessage('{"type":"join","name":"Alice"}')).toEqual({ type: "join", name: "Alice" });
    expect(
      parseClientMessage('{"type":"input","up":true,"down":false,"left":false,"right":true}'),
    ).toEqual({ type: "input", up: true, down: false, left: false, right: true });
    expect(parseClientMessage('{"type":"setElement","element":"ice"}')).toEqual({
      type: "setElement",
      element: "ice",
    });
  });

  it("parses debugDamage", () => {
    expect(parseClientMessage('{"type":"debugDamage"}')).toEqual({ type: "debugDamage" });
  });

  it("rejects invalid messages", () => {
    expect(parseClientMessage("not json")).toBeNull();
    expect(parseClientMessage("null")).toBeNull();
    expect(parseClientMessage('{"type":"unknown"}')).toBeNull();
    expect(parseClientMessage('{"type":"join","name":5}')).toBeNull();
    expect(parseClientMessage('{"type":"input","up":true}')).toBeNull();
    expect(parseClientMessage('{"type":"setElement","element":"air"}')).toBeNull();
  });

  it("does not copy extra fields", () => {
    expect(parseClientMessage('{"type":"join","name":"Alice","x":5}')).toEqual({ type: "join", name: "Alice" });
  });
});

describe("stats", () => {
  it("gives players 100 max health, 5% regen, 0 armour, 10 attack and 0 XP in every element by default", () => {
    expect(DEFAULT_PLAYER_STATS).toEqual({
      maxHealth: 100,
      regenPercent: 5,
      armour: 0,
      attack: 10,
      elementXp: { fire: 0, lava: 0, earth: 0, nature: 0, ice: 0, water: 0, steam: 0 },
    });
    expect(elementLevels(DEFAULT_PLAYER_STATS.elementXp)).toEqual(perElement(1));
  });

  it("derives element levels from element XP", () => {
    expect(elementLevels({ ...perElement(0), fire: 83, water: 1154 })).toMatchObject({ fire: 2, water: 10, ice: 1 });
  });

  it("total level is the sum of all element levels", () => {
    expect(totalLevel(elementLevels(DEFAULT_PLAYER_STATS.elementXp))).toBe(7);
    expect(totalLevel({ fire: 3, lava: 0, earth: 2, nature: 0, ice: 0, water: 5, steam: 1 })).toBe(11);
  });

  it("computes health regen in HP per second", () => {
    expect(regenPerSecond({ maxHealth: 100, regenPercent: 5 })).toBe(5);
    expect(regenPerSecond({ maxHealth: 50, regenPercent: 5 })).toBe(2.5);
  });

  it("copies stats without shared objects", () => {
    const copy = cloneStats(DEFAULT_PLAYER_STATS);
    copy.elementXp.fire = 99;
    expect(DEFAULT_PLAYER_STATS.elementXp.fire).toBe(0);
  });

  it("Goblin: 50 max health, 5% regen, 0 armour, 5 attack, every element at level 1", () => {
    const goblin = NPC_TYPES.find((t) => t.name === "Goblin")!;
    expect(goblin.element).toBe("earth");
    expect(goblin.stats).toMatchObject({ maxHealth: 50, regenPercent: 5, armour: 0, attack: 5 });
    expect(totalLevel(elementLevels(goblin.stats.elementXp))).toBe(7);
  });
});

describe("levels (RuneScape XP formula)", () => {
  it.each([
    [1, 0],
    [2, 83],
    [3, 174],
    [10, 1154],
    [50, 101333],
    [92, 6517253],
    [99, 13034431],
  ])("level %i needs %i XP", (level, xp) => {
    expect(xpForLevel(level)).toBe(xp);
  });

  it("rejects levels outside 1..99", () => {
    expect(() => xpForLevel(0)).toThrow(RangeError);
    expect(() => xpForLevel(100)).toThrow(RangeError);
    expect(() => xpForLevel(1.5)).toThrow(RangeError);
  });

  it("gives the level for an amount of XP", () => {
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(82.99)).toBe(1);
    expect(levelForXp(83)).toBe(2);
    expect(levelForXp(1153)).toBe(9);
    expect(levelForXp(1154)).toBe(10);
  });

  it("is capped at level 99, XP above that does not raise the level", () => {
    expect(MAX_LEVEL).toBe(99);
    expect(levelForXp(13034431)).toBe(99);
    expect(levelForXp(200_000_000)).toBe(99);
  });

  it("levelForXp and xpForLevel agree for every level", () => {
    for (let level = 1; level <= MAX_LEVEL; level++) {
      expect(levelForXp(xpForLevel(level))).toBe(level);
      if (level > 1) expect(levelForXp(xpForLevel(level) - 1)).toBe(level - 1);
    }
  });
});

describe("levelProgress", () => {
  it("measures progress from the start of the current level", () => {
    // 120 XP: level 2 starts at 83, level 3 at 174
    expect(levelProgress(120)).toEqual({ level: 2, current: 37, needed: 91, fraction: 37 / 91 });
  });

  it("starts at 0 at level 1", () => {
    expect(levelProgress(0)).toEqual({ level: 1, current: 0, needed: 83, fraction: 0 });
  });

  it("is full at level 99", () => {
    expect(levelProgress(13_034_431)).toMatchObject({ level: 99, needed: 0, fraction: 1 });
    expect(levelProgress(20_000_000)).toMatchObject({ level: 99, fraction: 1 });
  });
});

describe("elemental damage bonus", () => {
  it.each([
    ["fire", "water", "earth", "steam"],
    ["water", "earth", "steam", "lava"],
    ["earth", "steam", "lava", "nature"],
    ["steam", "lava", "nature", "ice"],
    ["lava", "nature", "ice", "fire"],
    ["nature", "ice", "fire", "water"],
    ["ice", "fire", "water", "earth"],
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
      strongAgainst: { plus50: ["water"], plus25: ["earth", "steam"] },
      weakAgainst: { plus50: ["ice"], plus25: ["lava", "nature"] },
    });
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
