import { describe, it, expect } from "vitest";
import {
  ELEMENTS,
  ELEMENT_COLORS,
  elementForKey,
  validateName,
  parseClientMessage,
  MAX_NAME_LENGTH,
  DEFAULT_PLAYER_STATS,
  NPC_TYPES,
  cloneStats,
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
  it("gives players 100 max health, 5% regen, 0 armour, 10 attack and every element at level 1 by default", () => {
    expect(DEFAULT_PLAYER_STATS).toEqual({
      maxHealth: 100,
      regenPercent: 5,
      armour: 0,
      attack: 10,
      elementLevels: { fire: 1, lava: 1, earth: 1, nature: 1, ice: 1, water: 1, steam: 1 },
    });
  });

  it("total level is the sum of all element levels", () => {
    expect(totalLevel(DEFAULT_PLAYER_STATS.elementLevels)).toBe(7);
    expect(totalLevel({ fire: 3, lava: 0, earth: 2, nature: 0, ice: 0, water: 5, steam: 1 })).toBe(11);
  });

  it("computes health regen in HP per second", () => {
    expect(regenPerSecond({ maxHealth: 100, regenPercent: 5 })).toBe(5);
    expect(regenPerSecond({ maxHealth: 50, regenPercent: 5 })).toBe(2.5);
  });

  it("copies stats without shared objects", () => {
    const copy = cloneStats(DEFAULT_PLAYER_STATS);
    copy.elementLevels.fire = 99;
    expect(DEFAULT_PLAYER_STATS.elementLevels.fire).toBe(1);
  });

  it("Goblin: 50 max health, 5% regen, 0 armour, 5 attack, only earth at level 1", () => {
    const goblin = NPC_TYPES.find((t) => t.name === "Goblin")!;
    expect(goblin.element).toBe("earth");
    expect(goblin.stats).toMatchObject({ maxHealth: 50, regenPercent: 5, armour: 0, attack: 5 });
    expect(goblin.stats.elementLevels.earth).toBe(1);
    expect(totalLevel(goblin.stats.elementLevels)).toBe(1);
  });
});
