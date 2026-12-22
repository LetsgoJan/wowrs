import { describe, it, expect } from "vitest";
import { DEFAULT_PLAYER_STATS, ELEMENTS, ELEMENT_COLORS, perElement, xpForLevel, type BallState } from "@wowrs/shared";
import { bountyLine, healthText, statLines } from "./statsPanel";

function ball(extra: Partial<BallState> = {}): BallState {
  return {
    ...DEFAULT_PLAYER_STATS,
    id: "a",
    name: "Alice",
    x: 0,
    y: 0,
    radius: 10,
    element: "water",
    isNpc: false,
    style: "melee",
    maxHealth: 100,
    health: 100,
    elementLevels: perElement(1),
    totalLevel: 7,
    inCombat: false,
    frozen: false,
    friendly: false,
    availableSpells: [],
    inputSeq: 0,
    vx: 0, vy: 0,
    speedFactor: 1,
    ...extra,
  };
}

describe("statsPanel", () => {
  it("shows health as current/max", () => {
    expect(healthText(ball({ health: 50 }))).toBe("50/100");
  });

  it("rounds health up, so a living player never shows 0", () => {
    expect(healthText(ball({ health: 0.3 }))).toBe("1/100");
    expect(healthText(ball({ health: 62.4 }))).toBe("63/100");
  });

  it("compact: shows only armour and attack below the health bar", () => {
    expect(statLines(ball(), false).map((l) => l.text)).toEqual(["Armour: 0", "Attack: 10"]);
  });

  it("shows the bounty of the Captain, and where to go when it is done", () => {
    expect(bountyLine({ npc: "Harpy", spawns: ["a", "b"] }).text).toBe("Harpies 2 / 10");
    expect(bountyLine({ npc: "Harpy", spawns: Array.from({ length: 10 }, (_, i) => `${i}`) }).text).toBe("Bounty: see the Captain");
  });

  it("expanded (inspect mode): shows all lines, with the level of every element, in the right order and colors", () => {
    const lines = statLines(ball({ elementLevels: { ...perElement(1), water: 4 } }), true);
    expect(lines.map((l) => l.text)).toEqual([
      "+5 HP/s",
      "Armour: 0",
      "Attack: 10",
      ...ELEMENTS.map((e) => (e === "water" ? "Water (4) - active" : `${e[0].toUpperCase()}${e.slice(1)} (1)`)),
      "Style: melee",
      "Total level: 7",
    ]);
    expect(lines[0].color).toBe("#66bb6a");
    expect(lines.slice(3, 10).map((l) => l.color)).toEqual(ELEMENTS.map((e) => ELEMENT_COLORS[e]));
    expect(lines[11].color).toBe("#ffffff");
  });

  it("expanded, for the own player: the three levels of every element and the combat style; attack to 2 decimals", () => {
    const styleXp = { melee: perElement(0), ranged: { ...perElement(0), water: xpForLevel(40) }, magic: { ...perElement(0), water: xpForLevel(20) } };
    const lines = statLines(ball({ styleXp, style: "ranged", attack: 10.6 }), true).map((l) => l.text);
    expect(lines).toContain("Water (melee 1, ranged 40, magic 20) - active");
    expect(lines).toContain("Style: ranged");
    expect(lines).toContain("Attack: 10.6");
  });

  it("shows regen in exact HP/s, depending on max health", () => {
    expect(statLines(ball({ maxHealth: 50 }), true)[0].text).toBe("+2.5 HP/s");
    expect(statLines(ball({ maxHealth: 123, regenPercent: 5 }), true)[0].text).toBe("+6.15 HP/s");
  });
});
