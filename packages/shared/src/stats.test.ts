import { describe, it, expect } from "vitest";
import { BALL_RADIUS } from "./constants";
import {
  FAR_NPC_TYPES,
  DEFAULT_PLAYER_STATS,
  NPC_TYPES,
  MAX_LEVEL,
  MOUNTAIN_NPCS,
  HEART_NPCS,
  cloneStats,
  elementLevels,
  isNpcName,
  perElement,
  playerAttack,
  playerMaxHealth,
  regenPerSecond,
  totalLevel,
} from "./index";

/** Every NPC type but those of Stonecrown, of the hearts of Frelyord and of the far lands, which have tests of their own below. */
const ELSEWHERE = NPC_TYPES.filter((t) => !MOUNTAIN_NPCS.includes(t.name) && !HEART_NPCS.includes(t.name) && !FAR_NPC_TYPES.some((far) => far.name === t.name));

describe("stats", () => {
  it("gives players 100 max health, 5% regen, 0 armour, 10 attack and 0 XP in every element by default", () => {
    expect(DEFAULT_PLAYER_STATS).toEqual({
      maxHealth: 100,
      regenPercent: 5,
      armour: 0,
      attack: 10,
      elementXp: { fire: 0, lava: 0, earth: 0, nature: 0, ice: 0, water: 0, air: 0 },
    });
    expect(elementLevels(DEFAULT_PLAYER_STATS.elementXp)).toEqual(perElement(1));
  });

  it("player max health is 65 + 5 per total level / 3, rounded down", () => {
    expect(playerMaxHealth(21)).toBe(100);
    expect(playerMaxHealth(60)).toBe(165);
    expect(playerMaxHealth(22)).toBe(101);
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
    expect(totalLevel({ fire: 3, lava: 0, earth: 2, nature: 0, ice: 0, water: 5, air: 1 })).toBe(11);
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

  it("Goblin: 385 max health, 5% regen, 0 armour, 15 attack, earth at level 20", () => {
    const goblin = NPC_TYPES.find((t) => t.name === "Goblin")!;
    expect(goblin.element).toBe("earth");
    expect(goblin.stats).toMatchObject({ maxHealth: 385, regenPercent: 5, armour: 0, attack: 15 });
    expect(goblin.stats.level).toBe(20);
  });

  it("baby NPCs: the weak first stats, 25% smaller, with the speed, ranges and specials of the grown-up version", () => {
    const type = (name: string) => NPC_TYPES.find((t) => t.name === name)!;
    const row = (name: string) => {
      const t = type(name);
      return [t.stats.maxHealth, t.stats.attack, t.stats.level, t.radius, t.spawnMarker];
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

  it("aggro ranges: Goblins the default of 100, Frogs 150, Ents 200", () => {
    const range = (name: string) => NPC_TYPES.find((t) => t.name === name)!.aggroRange;
    expect([range("Goblin"), range("Frog"), range("Ent")]).toEqual([100, 150, 200]);
  });

  it("passive NPCs only get aggro when a player almost touches them", () => {
    for (const name of ["Crab", "Crow", "Turtle", "Mountain Goat", "Swamp Toad", "Mammoth", "Baby Crab", "Baby Crow"]) {
      const t = NPC_TYPES.find((t) => t.name === name)!;
      const beyondTouch = t.aggroRange - t.radius - BALL_RADIUS;
      expect([name, beyondTouch >= 0 && beyondTouch <= 20]).toEqual([name, true]);
    }
  });

  it("leash ranges: Crows the default of 300, Wolves 400", () => {
    const leash = Object.fromEntries(ELSEWHERE.map((t) => [t.name, t.leashRange]));
    expect(leash).toEqual({
      Goblin: 300,
      Frog: 300,
      Ent: 300,
      Crow: 300,
      Wolf: 400,
      Gollum: 300,
      "Lava Gollum": 300,
      "Baby Giant": 300,
      Giant: 400,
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
      "Baby Crow": 300,
      "Baby Crab": 300,
      "Baby Snow Fox": 400,
    });
  });

  it("the new NPC types have the agreed stats", () => {
    const row = (name: string) => {
      const t = NPC_TYPES.find((t) => t.name === name)!;
      return [t.stats.maxHealth, t.stats.attack, t.speed, t.aggroRange, t.element, t.stats.level, t.spawnMarker];
    };
    expect(row("Crow")).toEqual([345, 18, 200, 30, "air", 22, "crowSpawn"]);
    expect(row("Wolf")).toEqual([365, 28, 300, 200, "ice", 27, "wolfSpawn"]);
    expect(row("Gollum")).toEqual([655, 89, 120, 100, "earth", 28, "gollumSpawn"]);
    expect(row("Lava Gollum")).toEqual([740, 97, 120, 100, "lava", 38, "lavaGollumSpawn"]);
    expect(row("Baby Giant")).toEqual([1825, 36, 130, 150, "earth", 40, "babyGiantSpawn"]);
    expect(row("Giant")).toEqual([100_000, 500, 300, 200, "earth", 1000, "giantSpawn"]);
    expect(row("Snow Fox")).toEqual([265, 26, 260, 200, "ice", 24, "snowFoxSpawn"]);
    expect(row("Frost Wraith")).toEqual([525, 23, 150, 200, "ice", 33, "frostWraithSpawn"]);
    expect(row("Yeti")).toEqual([925, 101, 120, 150, "ice", 38, "yetiSpawn"]);
    expect(row("Mammoth")).toEqual([3405, 45, 110, 30, "ice", 57, "mammothSpawn"]);
    expect(row("Crab")).toEqual([245, 19, 120, 30, "water", 19, "crabSpawn"]);
    expect(row("Turtle")).toEqual([1905, 17, 80, 35, "earth", 26, "turtleSpawn"]);
    expect(row("Sea Lion")).toEqual([655, 30, 220, 60, "water", 34, "seaLionSpawn"]);
    expect(row("Water Spirit")).toEqual([350, 60, 170, 200, "water", 40, "waterSpiritSpawn"]);
    expect(row("Shark")).toEqual([1755, 69, 260, 250, "water", 56, "sharkSpawn"]);
    expect(row("Mosquito")).toEqual([150, 11, 280, 120, "nature", 21, "mosquitoSpawn"]);
    expect(row("Leech")).toEqual([325, 12, 100, 60, "water", 21, "leechSpawn"]);
    expect(row("Swamp Toad")).toEqual([460, 16, 150, 40, "nature", 31, "swampToadSpawn"]);
    expect(row("Bog Troll")).toEqual([1240, 46, 120, 100, "earth", 42, "bogTrollSpawn"]);
    expect(row("Hydra")).toEqual([4420, 55, 90, 200, "nature", 61, "hydraSpawn"]);
    for (const t of NPC_TYPES) {
      expect(t.stats.regenPercent).toBe(5);
      expect(t.stats.armour).toBe(0);
    }
  });

  it("Gollums hit every 3 seconds; Lava Gollums also burn 15 per second for 4 seconds", () => {
    const special = (name: string) => {
      const t = NPC_TYPES.find((t) => t.name === name)!;
      return [t.hitIntervalMs, t.burn];
    };
    expect(special("Gollum")).toEqual([3000, undefined]);
    expect(special("Lava Gollum")).toEqual([3000, { damagePerSecond: 15, durationMs: 4000 }]);
    for (const name of ["Goblin", "Frog", "Ent", "Crow", "Wolf", "Baby Giant", "Giant", "Snow Fox", "Frost Wraith"]) expect(special(name)).toEqual([undefined, undefined]);
  });

  it("Yetis hit every 3 seconds and each hit freezes for 1.5 seconds; no other NPC freezes", () => {
    const yeti = NPC_TYPES.find((t) => t.name === "Yeti")!;
    expect([yeti.hitIntervalMs, yeti.freezeMs, yeti.burn]).toEqual([3000, 1500, undefined]);
    for (const t of ELSEWHERE) if (t !== yeti) expect(t.freezeMs).toBeUndefined();
  });

  it("Water Spirits steal 100% of the damage they deal as life, Leeches 300%", () => {
    const steal: Record<string, number> = { "Water Spirit": 100, Leech: 300 };
    for (const t of ELSEWHERE) expect(t.lifeStealPercent).toBe(steal[t.name]);
  });

  it("only Sharks have bloodlust: 75% more damage below half health", () => {
    for (const t of ELSEWHERE) {
      expect(t.bloodlust).toEqual(t.name === "Shark" ? { belowHealthPercent: 50, bonusPercent: 75 } : undefined);
    }
  });

  it("only Swamp Toads poison: a stack of 3 per second for 5 seconds every second, at most 5", () => {
    for (const t of ELSEWHERE) {
      expect(t.poison).toEqual(
        t.name === "Swamp Toad" ? { damagePerSecond: 3, durationMs: 5000, maxStacks: 5, intervalMs: 1000 } : undefined,
      );
    }
  });

  it("only Bog Trolls regenerate at all times: 3% per second", () => {
    for (const t of ELSEWHERE) expect(t.constantRegenPercent).toBe(t.name === "Bog Troll" ? 3 : undefined);
  });

  it("only Hydras give every opponent their full attack", () => {
    for (const t of ELSEWHERE) expect(t.fullAttackOnEach).toBe(t.name === "Hydra" ? true : undefined);
  });

  it("the NPCs of the hearts of Frelyord have the agreed stats and specials", () => {
    const row = (name: string) => {
      const t = NPC_TYPES.find((t) => t.name === name)!;
      return [t.radius, t.stats.maxHealth, t.stats.attack, t.speed, t.aggroRange, t.leashRange, t.element, t.stats.level, t.hitIntervalMs, t.burn];
    };
    expect(HEART_NPCS.map(row)).toEqual([
      [7, 520, 24, 230, 150, 400, "fire", 32, undefined, undefined],
      [13, 2400, 95, 130, 150, 350, "fire", 56, 2000, { damagePerSecond: 25, durationMs: 4000 }],
      [16, 3200, 130, 90, 120, 300, "lava", 60, 3000, { damagePerSecond: 25, durationMs: 4000 }],
      [17, 3000, 40, 120, 200, 300, "nature", 56, undefined, undefined],
      [17, 3600, 120, 80, 150, 300, "earth", 60, 3000, undefined],
    ]);
    for (const name of HEART_NPCS) {
      const t = NPC_TYPES.find((t) => t.name === name)!;
      expect([t.freezeMs, t.lifeStealPercent, t.bloodlust, t.poison, t.constantRegenPercent, t.fullAttackOnEach, t.herdRange, t.aggroSlowPercent]).toEqual(
        Array(8).fill(undefined),
      );
    }
  });

  it("Mammoths have a herd of 400 units, Mosquitoes a swarm of 300", () => {
    const herd: Record<string, number> = { Mammoth: 400, Mosquito: 300, "Baby Mosquito": 300 };
    for (const t of ELSEWHERE) expect(t.herdRange).toBe(herd[t.name]);
  });

  it("only Frost Wraiths slow the player they have aggro on, by 50%", () => {
    const slow = (name: string) => NPC_TYPES.find((t) => t.name === name)!.aggroSlowPercent;
    expect([slow("Goblin"), slow("Frog"), slow("Ent"), slow("Frost Wraith"), slow("Snow Fox")]).toEqual([
      undefined, undefined, undefined, 50, undefined,
    ]);
  });

  it("Frog: 270 max health, 5% regen, 0 armour, 50 attack, water at level 28", () => {
    const frog = NPC_TYPES.find((t) => t.name === "Frog")!;
    expect(frog.element).toBe("water");
    expect(frog.stats).toMatchObject({ maxHealth: 270, regenPercent: 5, armour: 0, attack: 50 });
    expect(frog.stats.level).toBe(28);
  });

  it("Ent: 1205 max health, 5% regen, 0 armour, 17 attack, nature at level 30", () => {
    const ent = NPC_TYPES.find((t) => t.name === "Ent")!;
    expect(ent.element).toBe("nature");
    expect(ent.stats).toMatchObject({ maxHealth: 1205, regenPercent: 5, armour: 0, attack: 17 });
    expect(ent.stats.level).toBe(30);
  });
});

describe("the NPCs of Frelyord (balanced for a total level of about 175 to 280)", () => {
  /** The first, low level version of every grown-up NPC: level of its element, max health, attack. */
  const FIRST: Record<string, [number, number, number]> = {
    Goblin: [1, 50, 5], Mosquito: [2, 25, 4], Crow: [3, 70, 7], Crab: [4, 60, 8], "Snow Fox": [6, 80, 12],
    Frog: [8, 100, 25], Leech: [8, 120, 6], Wolf: [10, 150, 15], Ent: [14, 600, 10], "Swamp Toad": [16, 250, 10],
    "Frost Wraith": [18, 300, 15], Gollum: [20, 400, 60], "Sea Lion": [20, 400, 20], Turtle: [22, 1200, 12],
    "Lava Gollum": [25, 500, 70], "Water Spirit": [28, 250, 45], "Bog Troll": [30, 900, 35], Yeti: [32, 700, 80],
    "Baby Giant": [40, 1500, 30], Shark: [45, 1500, 60], Mammoth: [50, 3000, 40], Hydra: [55, 4000, 50],
  };
  const grownUp = NPC_TYPES.filter((t) => FIRST[t.name]);
  /** The levels that were changed later, to say how hard the NPC really is (its health and attack stayed the same). */
  const CHANGED: Record<string, number> = { Crab: 19, Leech: 21, Turtle: 26, Gollum: 28, Frog: 28, Yeti: 38, "Baby Giant": 40, Shark: 56 };

  it("covers every grown-up NPC except the Giant, that nobody can defeat", () => {
    expect(grownUp).toHaveLength(Object.keys(FIRST).length);
    const giant = NPC_TYPES.find((t) => t.name === "Giant")!;
    expect([giant.stats.maxHealth, giant.stats.attack, giant.stats.level]).toEqual([100_000, 500, 1000]);
  });

  it("new level = 20 + (old level - 1) x 0.75, unless it was changed later; max health and attack grow like a player's from the old level to the new", () => {
    // The health of a player then, before the combat styles: 65 + 5 per level of all 7 elements together.
    const playerHealth = (level: number) => 65 + 5 * 7 * level;
    const playerHit = (level: number) => 9 + level;
    for (const t of grownUp) {
      const [old, health, attack] = FIRST[t.name];
      const level = Math.round(20 + (old - 1) * 0.75);
      const expected = [CHANGED[t.name] ?? level, Math.round((health * playerHealth(level)) / playerHealth(old) / 5) * 5, Math.round((attack * playerHit(level)) / playerHit(old))];
      expect([t.name, t.stats.level, t.stats.maxHealth, t.stats.attack]).toEqual([t.name, ...expected]);
    }
  });
});

describe("the NPCs of Stonecrown and Frostpeak", () => {
  it("have the agreed stats and specials", () => {
    const rows = MOUNTAIN_NPCS.map((name) => {
      const { stats, speed, aggroRange, leashRange, element, name: _name, radius: _radius, spawnMarker: _marker, ...specials } = NPC_TYPES.find((t) => t.name === name)!;
      return [name, element, stats.level, stats.maxHealth, stats.attack, speed, aggroRange, leashRange, specials];
    });
    expect(rows).toEqual([
      ["Mountain Goat", "earth", 40, 650, 30, 220, 35, 300, { herdRange: 150 }],
      ["Harpy", "air", 44, 800, 45, 280, 180, 450, { style: "ranged" }],
      ["Snow Leopard", "ice", 48, 950, 50, 310, 200, 450, {}],
      ["Storm Spirit", "air", 52, 1100, 60, 190, 200, 350, { style: "magic" }],
      ["Mountain Troll", "nature", 52, 2000, 45, 130, 150, 300, {}],
      ["Stone Golem", "earth", 54, 2800, 110, 90, 100, 300, { hitIntervalMs: 3000 }],
      ["Dragon", "fire", 120, 9000, 120, 140, 400, 800, { hitIntervalMs: 2000, burn: { damagePerSecond: 40, durationMs: 4000 }, fullAttackOnEach: true, style: "ranged", shootingRangeFactor: 2, switchesElement: { elements: ["fire", "lava"], everyMs: 3000 } }],
    ]);
    // The Dragon is for a group: its level is above that of any player.
    expect(NPC_TYPES.find((t) => t.name === "Dragon")!.stats.level).toBeGreaterThan(MAX_LEVEL);
  });
});

describe("the strong NPCs of the lands around the town", () => {
  it("have the agreed stats and specials", () => {
    const rows = FAR_NPC_TYPES.map(({ stats, speed, aggroRange, leashRange, element, name, radius, spawnMarker: _, ...specials }) => [
      name, element, stats.level, radius, stats.maxHealth, stats.attack, speed, aggroRange, leashRange, specials,
    ]);
    expect(rows).toEqual([
      ["Salamander", "fire", 54, 13, 2300, 75, 215, 160, 400, {}],
      ["Lava Serpent", "lava", 53, 14, 2200, 82, 170, 200, 400, { style: "ranged" }],
      ["Cave Bear", "earth", 52, 16, 2400, 70, 230, 120, 400, {}],
      ["Dire Boar", "nature", 53, 12, 2200, 70, 270, 150, 450, {}],
      ["Frost Archer", "ice", 55, 10, 2200, 85, 180, 220, 400, { style: "ranged" }],
      ["Marsh Crocodile", "water", 56, 16, 2500, 80, 240, 120, 400, {}],
      ["Griffin", "air", 55, 15, 2200, 70, 290, 180, 500, {}],
      ["Hellhound", "fire", 68, 13, 3700, 85, 280, 200, 450, { herdRange: 200 }],
      ["Obsidian Knight", "lava", 69, 14, 4600, 145, 210, 160, 400, { hitIntervalMs: 2000 }],
      ["Basilisk", "earth", 68, 17, 4500, 325, 150, 200, 400, { style: "magic", hitIntervalMs: 2000, aggroSlowPercent: 40 }],
      ["Giant Spider", "nature", 67, 15, 4200, 60, 230, 180, 450, { style: "ranged", poison: { damagePerSecond: 8, durationMs: 5000, maxStacks: 5, intervalMs: 1000 } }],
      ["Ice Golem", "ice", 68, 18, 4500, 150, 195, 150, 400, { hitIntervalMs: 3000, freezeMs: 1500 }],
      ["Siren", "water", 69, 11, 4300, 130, 180, 220, 400, { style: "magic", lifeStealPercent: 100 }],
      ["Djinn", "air", 67, 13, 4200, 175, 220, 200, 450, { style: "magic" }],
      ["Phoenix", "fire", 82, 15, 6500, 50, 230, 220, 500, { style: "ranged", burn: { damagePerSecond: 25, durationMs: 4000 } }],
      ["Ember Wyrm", "lava", 80, 19, 6100, 370, 180, 220, 450, { style: "magic", hitIntervalMs: 2000, burn: { damagePerSecond: 30, durationMs: 4000 } }],
      ["Burrower", "earth", 79, 16, 5700, 74, 270, 120, 450, {}],
      ["Forest Guardian", "nature", 81, 20, 6400, 145, 150, 200, 400, { style: "magic", constantRegenPercent: 0.8 }],
      ["Sabertooth", "ice", 80, 15, 5500, 58, 300, 220, 500, { bloodlust: { belowHealthPercent: 50, bonusPercent: 100 } }],
      ["Sea Serpent", "water", 81, 18, 6100, 102, 230, 220, 450, { style: "ranged" }],
      ["Thunderbird", "air", 80, 17, 5800, 108, 300, 250, 550, { style: "ranged" }],
      ["Inferno Titan", "fire", 92, 24, 8500, 360, 150, 220, 450, { style: "magic", hitIntervalMs: 2000, burn: { damagePerSecond: 40, durationMs: 4000 } }],
      ["Volcano Colossus", "lava", 93, 25, 9500, 130, 190, 180, 450, { hitIntervalMs: 3000, burn: { damagePerSecond: 20, durationMs: 4000 } }],
      ["Mountain King", "earth", 91, 21, 8800, 165, 210, 180, 450, { hitIntervalMs: 2500, fullAttackOnEach: true }],
      ["Wyvern", "nature", 90, 20, 7500, 44, 280, 250, 550, { style: "ranged", poison: { damagePerSecond: 12, durationMs: 5000, maxStacks: 5, intervalMs: 1000 } }],
      ["Frost Giant", "ice", 92, 24, 8900, 130, 215, 180, 450, { hitIntervalMs: 3000, freezeMs: 1500 }],
      ["Kraken", "water", 91, 24, 8100, 49, 215, 180, 450, { fullAttackOnEach: true, lifeStealPercent: 100 }],
      ["Tempest Lord", "air", 92, 17, 8200, 150, 200, 300, 650, { style: "magic", shootingRangeFactor: 1.8, lifeStealPercent: 75 }],
    ]);
  });

  it("no player can take their names", () => {
    for (const { name } of FAR_NPC_TYPES) expect([name, isNpcName(name)]).toEqual([name, true]);
  });
});
