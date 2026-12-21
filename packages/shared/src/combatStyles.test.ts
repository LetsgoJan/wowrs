import { describe, expect, it } from "vitest";
import {
  bestElementLevels,
  emptyStyleXp,
  styleAttackLevel,
  styleDamageMultiplier,
  styleLevels,
  styleTotalLevel,
  xpPerElement,
} from "./combatStyles";
import { NPC_TYPES, npcStyle } from "./npcs";

const npcStyleOf = (name: string) => npcStyle(NPC_TYPES.find((t) => t.name === name)!);
import { xpForLevel } from "./levels";
import { playerAttack, playerMaxHealth } from "./stats";

describe("combat styles", () => {
  it("a new player has 21 levels at 1: total level 21, 100 health", () => {
    expect(styleTotalLevel(emptyStyleXp())).toBe(21);
    expect(playerMaxHealth(styleTotalLevel(emptyStyleXp()))).toBe(100);
  });

  it("attack = 9 + 60% of the active style + 20% of each other style of the active element", () => {
    const xp = emptyStyleXp();
    xp.ranged.fire = xpForLevel(40);
    xp.magic.fire = xpForLevel(20);
    xp.melee.fire = xpForLevel(10);
    xp.ranged.ice = xpForLevel(99); // another element does not count
    expect(playerAttack(styleAttackLevel(styleLevels(xp), "fire", "ranged"))).toBeCloseTo(39);
    expect(playerAttack(styleAttackLevel(styleLevels(emptyStyleXp()), "fire", "melee"))).toBeCloseTo(10);
  });

  it("melee beats ranged, ranged beats magic, magic beats melee, by 30%", () => {
    expect(styleDamageMultiplier("melee", "ranged")).toBe(1.3);
    expect(styleDamageMultiplier("ranged", "magic")).toBe(1.3);
    expect(styleDamageMultiplier("magic", "melee")).toBe(1.3);
    expect(styleDamageMultiplier("ranged", "melee")).toBe(1);
    expect(styleDamageMultiplier("melee", "melee")).toBe(1);
  });

  it("the element level is the best of the three styles; XP per element adds them up", () => {
    const xp = emptyStyleXp();
    xp.magic.water = xpForLevel(30);
    xp.melee.water = xpForLevel(12);
    expect(bestElementLevels(xp).water).toBe(30);
    expect(bestElementLevels(xp).fire).toBe(1);
    expect(xpPerElement(xp).water).toBe(xpForLevel(30) + xpForLevel(12));
  });

  it("NPCs have the agreed styles; babies fight like the grown-up", () => {
    expect(["Goblin", "Baby Goblin", "Harpy", "Ent", "Fire Imp", "Wolf", "Hydra", "Dragon"].map(npcStyleOf)).toEqual([
      "ranged",
      "ranged",
      "ranged",
      "magic",
      "magic",
      "melee",
      "melee",
      "ranged",
    ]);
  });
});
