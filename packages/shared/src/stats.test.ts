import { describe, it, expect } from "vitest";
import {
  DEFAULT_PLAYER_STATS,
  NPC_TYPES,
  cloneStats,
  elementLevels,
  perElement,
  playerAttack,
  playerMaxHealth,
  regenPerSecond,
  totalLevel,
} from "./index";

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

  it("player max health is 65 + 5 per total level", () => {
    expect(playerMaxHealth(7)).toBe(100);
    expect(playerMaxHealth(20)).toBe(165);
  });

  it("player attack is 9 + the level of the active element", () => {
    expect(playerAttack(1)).toBe(10);
    expect(playerAttack(14)).toBe(23);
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

  it("NPC speeds: Frogs run at 300, the others at the default of 150", () => {
    const speed = (name: string) => NPC_TYPES.find((t) => t.name === name)!.speed;
    expect([speed("Goblin"), speed("Frog"), speed("Ent")]).toEqual([150, 300, 150]);
  });

  it("aggro ranges: Ents 200, the others the default of 100", () => {
    const range = (name: string) => NPC_TYPES.find((t) => t.name === name)!.aggroRange;
    expect([range("Goblin"), range("Frog"), range("Ent")]).toEqual([100, 100, 200]);
  });

  it("every NPC type has the default leash range of 300", () => {
    for (const t of NPC_TYPES) expect(t.leashRange).toBe(300);
  });

  it("only Ents have a special: a 25% slow on the player they have aggro on", () => {
    const slow = (name: string) => NPC_TYPES.find((t) => t.name === name)!.aggroSlowPercent;
    expect([slow("Goblin"), slow("Frog"), slow("Ent")]).toEqual([undefined, undefined, 25]);
  });

  it("Frog: 100 max health, 5% regen, 0 armour, 25 attack, water at level 8", () => {
    const frog = NPC_TYPES.find((t) => t.name === "Frog")!;
    expect(frog.element).toBe("water");
    expect(frog.stats).toMatchObject({ maxHealth: 100, regenPercent: 5, armour: 0, attack: 25 });
    const levels = elementLevels(frog.stats.elementXp);
    expect(levels).toEqual({ ...perElement(1), water: 8 });
    expect(totalLevel(levels)).toBe(14);
  });

  it("Ent: 600 max health, 5% regen, 0 armour, 10 attack, nature at level 14", () => {
    const ent = NPC_TYPES.find((t) => t.name === "Ent")!;
    expect(ent.element).toBe("nature");
    expect(ent.stats).toMatchObject({ maxHealth: 600, regenPercent: 5, armour: 0, attack: 10 });
    const levels = elementLevels(ent.stats.elementXp);
    expect(levels).toEqual({ ...perElement(1), nature: 14 });
    expect(totalLevel(levels)).toBe(20);
  });
});
