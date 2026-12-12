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

  it("baby NPCs: the weak first stats, 25% smaller, with the speed, ranges and specials of the grown-up version", () => {
    const type = (name: string) => NPC_TYPES.find((t) => t.name === name)!;
    const row = (name: string) => {
      const t = type(name);
      return [t.stats.maxHealth, t.stats.attack, elementLevels(t.stats.elementXp)[t.element], t.radius, t.spawnMarker];
    };
    expect(row("Baby Goblin")).toEqual([50, 5, 1, 6, "babyGoblinSpawn"]);
    expect(row("Baby Mosquito")).toEqual([25, 4, 2, 3, "babyMosquitoSpawn"]);
    expect(row("Baby Crow")).toEqual([70, 7, 3, 5.25, "babyCrowSpawn"]);
    expect(row("Baby Crab")).toEqual([60, 8, 4, 4.5, "babyCrabSpawn"]);
    expect(row("Baby Snow Fox")).toEqual([80, 12, 6, 6, "babySnowFoxSpawn"]);
    for (const name of ["Goblin", "Mosquito", "Crow", "Crab", "Snow Fox"]) {
      const { name: _a, radius: _b, stats: _c, spawnMarker: _d, ...rest } = type(name);
      const { name: _e, radius: _f, stats: _g, spawnMarker: _h, ...babyRest } = type(`Baby ${name}`);
      expect(babyRest, name).toEqual(rest);
    }
  });

  it("NPC speeds: Frogs run at 300, the others at the default of 150", () => {
    const speed = (name: string) => NPC_TYPES.find((t) => t.name === name)!.speed;
    expect([speed("Goblin"), speed("Frog"), speed("Ent")]).toEqual([150, 300, 150]);
  });

  it("aggro ranges: Ents 200, the others the default of 100", () => {
    const range = (name: string) => NPC_TYPES.find((t) => t.name === name)!.aggroRange;
    expect([range("Goblin"), range("Frog"), range("Ent")]).toEqual([100, 100, 200]);
  });

  it("leash ranges: Crows 800, Wolves 400, the others the default of 300", () => {
    const leash = Object.fromEntries(NPC_TYPES.map((t) => [t.name, t.leashRange]));
    expect(leash).toEqual({
      Goblin: 300,
      Frog: 300,
      Ent: 300,
      Crow: 800,
      Wolf: 400,
      Gollum: 300,
      "Lava Gollum": 300,
      "Baby Giant": 300,
      Giant: 300,
      "Snow Fox": 400,
      "Frost Wraith": 300,
      Yeti: 300,
      Mammoth: 450,
      Crab: 300,
      Turtle: 300,
      "Sea Lion": 350,
      "Water Spirit": 350,
      Shark: 500,
      Mosquito: 400,
      Leech: 300,
      "Swamp Toad": 300,
      "Bog Troll": 300,
      Hydra: 300,
      "Baby Goblin": 300,
      "Baby Mosquito": 400,
      "Baby Crow": 800,
      "Baby Crab": 300,
      "Baby Snow Fox": 400,
    });
  });

  it("the new NPC types have the agreed stats", () => {
    const row = (name: string) => {
      const t = NPC_TYPES.find((t) => t.name === name)!;
      const levels = elementLevels(t.stats.elementXp);
      return [t.stats.maxHealth, t.stats.attack, t.speed, t.aggroRange, t.element, levels[t.element], t.spawnMarker];
    };
    expect(row("Crow")).toEqual([70, 7, 200, 100, "steam", 3, "crowSpawn"]);
    expect(row("Wolf")).toEqual([150, 15, 300, 150, "ice", 10, "wolfSpawn"]);
    expect(row("Gollum")).toEqual([400, 60, 120, 100, "earth", 20, "gollumSpawn"]);
    expect(row("Lava Gollum")).toEqual([500, 70, 120, 100, "lava", 25, "lavaGollumSpawn"]);
    expect(row("Baby Giant")).toEqual([1500, 30, 130, 150, "earth", 40, "babyGiantSpawn"]);
    expect(row("Giant")).toEqual([100_000, 500, 100, 0, "earth", 99, "giantSpawn"]);
    expect(row("Snow Fox")).toEqual([80, 12, 260, 150, "ice", 6, "snowFoxSpawn"]);
    expect(row("Frost Wraith")).toEqual([300, 15, 150, 200, "ice", 18, "frostWraithSpawn"]);
    expect(row("Yeti")).toEqual([700, 80, 120, 100, "ice", 32, "yetiSpawn"]);
    expect(row("Mammoth")).toEqual([3000, 40, 110, 30, "ice", 50, "mammothSpawn"]);
    expect(row("Crab")).toEqual([60, 8, 120, 80, "water", 4, "crabSpawn"]);
    expect(row("Turtle")).toEqual([1200, 12, 80, 100, "earth", 22, "turtleSpawn"]);
    expect(row("Sea Lion")).toEqual([400, 20, 220, 120, "water", 20, "seaLionSpawn"]);
    expect(row("Water Spirit")).toEqual([250, 45, 170, 150, "water", 28, "waterSpiritSpawn"]);
    expect(row("Shark")).toEqual([1500, 60, 260, 180, "water", 45, "sharkSpawn"]);
    expect(row("Mosquito")).toEqual([25, 4, 280, 120, "nature", 2, "mosquitoSpawn"]);
    expect(row("Leech")).toEqual([120, 6, 100, 60, "water", 8, "leechSpawn"]);
    expect(row("Swamp Toad")).toEqual([250, 10, 150, 100, "nature", 16, "swampToadSpawn"]);
    expect(row("Bog Troll")).toEqual([900, 35, 120, 100, "earth", 30, "bogTrollSpawn"]);
    expect(row("Hydra")).toEqual([4000, 50, 90, 150, "nature", 55, "hydraSpawn"]);
    for (const t of NPC_TYPES) {
      expect(t.stats.regenPercent).toBe(5);
      expect(t.stats.armour).toBe(0);
      // Every other element at level 1.
      const levels = elementLevels(t.stats.elementXp);
      for (const [e, l] of Object.entries(levels)) if (e !== t.element) expect(l).toBe(1);
    }
  });

  it("Gollums hit every 3 seconds; Lava Gollums also burn 5 per second for 4 seconds", () => {
    const special = (name: string) => {
      const t = NPC_TYPES.find((t) => t.name === name)!;
      return [t.hitIntervalMs, t.burn];
    };
    expect(special("Gollum")).toEqual([3000, undefined]);
    expect(special("Lava Gollum")).toEqual([3000, { damagePerSecond: 5, durationMs: 4000 }]);
    for (const name of ["Goblin", "Frog", "Ent", "Crow", "Wolf", "Baby Giant", "Giant", "Snow Fox", "Frost Wraith"]) expect(special(name)).toEqual([undefined, undefined]);
  });

  it("Yetis hit every 3 seconds and each hit freezes for 1 second; no other NPC freezes", () => {
    const yeti = NPC_TYPES.find((t) => t.name === "Yeti")!;
    expect([yeti.hitIntervalMs, yeti.freezeMs, yeti.burn]).toEqual([3000, 1000, undefined]);
    for (const t of NPC_TYPES) if (t !== yeti) expect(t.freezeMs).toBeUndefined();
  });

  it("Water Spirits steal 50% of the damage they deal as life, Leeches 100%", () => {
    const steal: Record<string, number> = { "Water Spirit": 50, Leech: 100 };
    for (const t of NPC_TYPES) expect(t.lifeStealPercent).toBe(steal[t.name]);
  });

  it("only Sharks have bloodlust: 50% more damage below half health", () => {
    for (const t of NPC_TYPES) {
      expect(t.bloodlust).toEqual(t.name === "Shark" ? { belowHealthPercent: 50, bonusPercent: 50 } : undefined);
    }
  });

  it("only Swamp Toads poison: a stack of 2 per second for 5 seconds every second, at most 5", () => {
    for (const t of NPC_TYPES) {
      expect(t.poison).toEqual(
        t.name === "Swamp Toad" ? { damagePerSecond: 2, durationMs: 5000, maxStacks: 5, intervalMs: 1000 } : undefined,
      );
    }
  });

  it("only Bog Trolls regenerate at all times: 3% per second", () => {
    for (const t of NPC_TYPES) expect(t.constantRegenPercent).toBe(t.name === "Bog Troll" ? 3 : undefined);
  });

  it("only Hydras give every opponent their full attack", () => {
    for (const t of NPC_TYPES) expect(t.fullAttackOnEach).toBe(t.name === "Hydra" ? true : undefined);
  });

  it("Mammoths have a herd of 400 units, Mosquitoes a swarm of 300", () => {
    const herd: Record<string, number> = { Mammoth: 400, Mosquito: 300, "Baby Mosquito": 300 };
    for (const t of NPC_TYPES) expect(t.herdRange).toBe(herd[t.name]);
  });

  it("Ents and Frost Wraiths slow the player they have aggro on by 25% and 40%", () => {
    const slow = (name: string) => NPC_TYPES.find((t) => t.name === name)!.aggroSlowPercent;
    expect([slow("Goblin"), slow("Frog"), slow("Ent"), slow("Frost Wraith"), slow("Snow Fox")]).toEqual([
      undefined, undefined, 25, 40, undefined,
    ]);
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
