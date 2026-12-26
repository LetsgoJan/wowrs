import { describe, it, expect } from "vitest";
import { DEFAULT_PLAYER_STATS, perElement, type BallState } from "@prymoris/shared";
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

  it("compact: shows only the attack below the health bar", () => {
    expect(statLines(ball(), false).map((l) => l.text)).toEqual(["Attack: 10"]);
  });

  it("shows the bounty of the Captain, and where to go when it is done", () => {
    expect(bountyLine({ npc: "Harpy", difficulty: "normal", spawns: ["a", "b"] }).text).toBe("Harpies 2 / 10");
    expect(bountyLine({ npc: "Kraken", difficulty: "hard", spawns: ["a", "a"] }).text).toBe("Krakens 2 / 5");
    expect(bountyLine({ npc: "Harpy", difficulty: "normal", spawns: Array.from({ length: 10 }, (_, i) => `${i}`) }).text).toBe("Bounty: see the Captain");
  });

  it("expanded (inspect mode): shows all lines in the right order and colors, without the levels of the elements", () => {
    const lines = statLines(ball({ style: "ranged", attack: 10.6 }), true);
    expect(lines.map((l) => l.text)).toEqual(["+5 HP/s", "Attack: 10.6", "Style: ranged", "Total level: 7"]);
    expect(lines[0].color).toBe("#66bb6a");
    expect(lines[3].color).toBe("#ffffff");
  });

  it("shows regen in exact HP/s, depending on max health", () => {
    expect(statLines(ball({ maxHealth: 50 }), true)[0].text).toBe("+2.5 HP/s");
    expect(statLines(ball({ maxHealth: 123, regenPercent: 5 }), true)[0].text).toBe("+6.15 HP/s");
  });
});
