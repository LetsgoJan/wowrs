import { describe, it, expect } from "vitest";
import { DEFAULT_PLAYER_STATS, ELEMENT_COLORS, type PlayerState } from "@wowrs/shared";
import { healthText, statLines } from "./statsPanel";

function player(extra: Partial<PlayerState> = {}): PlayerState {
  return {
    ...DEFAULT_PLAYER_STATS,
    id: "a",
    name: "Jan",
    x: 0,
    y: 0,
    element: "water",
    isNpc: false,
    health: 100,
    totalLevel: 7,
    ...extra,
  };
}

describe("statsPanel", () => {
  it("toont health als current/max", () => {
    expect(healthText(player({ health: 50 }))).toBe("50/100");
  });

  it("rondt health naar boven af, zodat een levende speler nooit 0 toont", () => {
    expect(healthText(player({ health: 0.3 }))).toBe("1/100");
    expect(healthText(player({ health: 62.4 }))).toBe("63/100");
  });

  it("toont de regels in de juiste volgorde en kleuren", () => {
    const lines = statLines(player({ elementLevels: { ...DEFAULT_PLAYER_STATS.elementLevels, water: 4 } }));
    expect(lines.map((l) => l.text)).toEqual([
      "+5 HP/s",
      "Armour: 0",
      "Attack: 10",
      "Water (4)",
      "Total level: 7",
    ]);
    expect(lines[0].color).toBe("#66bb6a");
    expect(lines[3].color).toBe(ELEMENT_COLORS.water);
    expect(lines[4].color).toBe("#ffffff");
  });

  it("toont regen in exacte HP/s, afhankelijk van max health", () => {
    expect(statLines(player({ maxHealth: 50 }))[0].text).toBe("+2,5 HP/s");
    expect(statLines(player({ maxHealth: 123, regenPercent: 5 }))[0].text).toBe("+6,15 HP/s");
  });
});
