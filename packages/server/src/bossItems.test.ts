import { describe, expect, it } from "vitest";
import { SHOOTING_SLOW_PERCENT, STOPPER, TICK_MS, emptyInventory, type Element, type Equipment, type NpcType } from "@prymoris/shared";
import type { Ball } from "./ball";
import { BOSS_DROPS, SKELETON_DROPS, dropBossItem } from "./bossDrops";
import { SKELETONS } from "./solo/skeletons";
import { SoloArena } from "./solo/testSolo";
import { parseProgress, serializeProgress } from "./progress";
import { GOBLIN, mapFromRows, openMap, testNpcType, testPlayer } from "./testBalls";
import { CENTER, EARTH_RANDOM, chooseSpell, hp, pos, testWorld, walking } from "./testWorld";
import type { World } from "./world";
import type { JobEvent } from "./jobs";

const DUMMY: NpcType = { ...GOBLIN, speed: 0, stats: { ...GOBLIN.stats, maxHealth: 10_000, attack: 0, regenPercent: 0 } };
const ticks = (world: World, ms: number, each?: () => void) => {
  for (let t = 0; t < ms; t += TICK_MS) {
    world.tick(TICK_MS);
    each?.();
  }
};

function wearing(equipment: Equipment, element: Element = "earth", map = openMap(200)): World {
  const world = testWorld(EARTH_RANDOM, map);
  world.addPlayer("a", "Alice");
  chooseSpell(world, "a", element);
  world.player("a")!.equipment = equipment;
  return world;
}

/** The dummy does nothing back, but must not evade. */
const fightsBack = (world: World, id: string) => void ((world.places() as readonly Ball[]).find((b) => b.id === id)!.brain!.dealt = true);

/** What a dummy lost after this long, hit by a player that wears this. */
function dealt(equipment: Equipment, ms: number, { element = "earth", style = "melee", away = 30, rest = 0 }: { element?: Element; style?: "melee" | "ranged" | "magic"; away?: number; rest?: number } = {}): number {
  const world = wearing(equipment, element);
  world.setStyle("a", style);
  const npc = world.spawnNpcAt(DUMMY, CENTER + away, CENTER);
  ticks(world, rest);
  world.aim("a", { x: CENTER + away, y: CENTER });
  world.aim("a", null);
  ticks(world, ms, () => fightsBack(world, npc));
  return 10_000 - hp(world, npc);
}

/** An NPC with this attack next to the player, that hits every `every` ms; how often the player lost health in `ms`. */
function hitsTaken(world: World, every: number, ms: number): number {
  const type = { ...testNpcType("Yeti", 10_000, 10, { hitIntervalMs: every, freezeMs: undefined }), element: "earth" as const };
  world.player("a")!.maxHealth = world.player("a")!.health = 100;
  world.spawnNpcAt(type, CENTER + type.radius + 11, CENTER);
  walking(world);
  let hits = 0;
  let before = hp(world);
  ticks(world, ms, () => {
    const now = hp(world);
    if (now < before) hits++;
    before = now;
  });
  return hits;
}

describe("the Tome of Fire", () => {
  it("burns for 10% extra over 4 seconds, with fire and lava only", () => {
    for (const element of ["fire", "lava"] as const) {
      const plain = dealt({}, 5000, { element });
      expect(dealt({ shield: "tomeOfFire" }, 5000, { element }) / plain).toBeCloseTo(1.1);
      expect(dealt({ shield: "tomeOfFire" }, 2000, { element }) / plain).toBeGreaterThan(1.03);
      expect(dealt({ shield: "tomeOfFire" }, 2000, { element }) / plain).toBeLessThan(1.07);
    }
    expect(dealt({ shield: "tomeOfFire" }, 5000)).toBeCloseTo(dealt({}, 5000));
  });

  it("adds up over several hits, shows as burning, and gives XP", () => {
    const total = (equipment: Equipment) => {
      const world = wearing(equipment, "fire");
      const npc = world.spawnNpcAt(DUMMY, CENTER + 30, CENTER);
      world.aim("a", { x: CENTER + 30, y: CENTER });
      ticks(world, 2500, () => fightsBack(world, npc)); // three swings
      const burning = world.stateOf(npc).burning;
      world.aim("a", null);
      ticks(world, 4500, () => fightsBack(world, npc));
      expect(world.stateOf(npc).burning).toBeUndefined();
      return { lost: 10_000 - hp(world, npc), xp: world.progress("a")!.styleXp.melee.fire, burning };
    };
    const [plain, tome] = [total({}), total({ shield: "tomeOfFire" })];
    expect([plain.burning, tome.burning]).toEqual([undefined, true]);
    expect(tome.lost / plain.lost).toBeCloseTo(1.1, 1);
    expect(tome.xp).toBeCloseTo(tome.lost);
  });
});

describe("the Warden's Shield", () => {
  it("blocks a whole hit every 8 seconds: 1 in 3 of a slow hitter", () => {
    expect(hitsTaken(wearing({}), 3000, 17_900)).toBe(6);
    expect(hitsTaken(wearing({ shield: "wardensShield" }), 3000, 17_900)).toBe(4);
  });

  it("also stops what the hit does besides damage, and shows it", () => {
    const world = wearing({ shield: "wardensShield" });
    const yeti = testNpcType("Yeti", 10_000, 10);
    world.spawnNpcAt(yeti, CENTER + yeti.radius + 11, CENTER);
    walking(world);
    ticks(world, 200);
    expect([hp(world), world.player("a")!.frozenMs]).toEqual([100, undefined]);
    expect(world.takeDamage()).toMatchObject([{ id: "a", blocked: true, amount: 0 }]);
  });

  it("does not come back sooner by taking it off or logging in again", () => {
    const world = wearing({ shield: "wardensShield" });
    hitsTaken(world, 3000, 1000);
    const saved = parseProgress(serializeProgress(world.progress("a")!), "earth");
    expect(saved.itemCooldowns!.wardensShield).toBeCloseTo(7000, -3);
    const again = testWorld();
    again.addPlayer("a", "Alice", { progress: saved });
    ticks(again, 1000);
    expect(again.player("a")!.itemCooldowns!.wardensShield).toBeCloseTo(saved.itemCooldowns!.wardensShield! - 1000);
    expect(parseProgress('{"itemCooldowns":{"timeStopper":1e9,"fish":3,"wardensShield":"x"}}', "earth").itemCooldowns).toEqual({ timeStopper: STOPPER.cooldownMs });
  });

  it("blocks a hit of a solo boss, but only one", () => {
    const solo = new SoloArena({ boss: "hermit" });
    solo.player!.equipment = { shield: "wardensShield" };
    const { health } = solo.player!;
    const battle = solo.battle as unknown as { hurt(damage: number, element: Element): boolean };
    expect([battle.hurt(100, "water"), solo.player!.health]).toEqual([false, health]);
    expect([battle.hurt(100, "water"), solo.player!.health]).toEqual([true, health - 100]);
  });
});

describe("the Heartwood Bow", () => {
  it("reaches 390 with ranged, and not further with magic", () => {
    const far = (equipment: Equipment, style: "ranged" | "magic") => dealt(equipment, 2500, { style, away: 380 });
    expect(far({}, "ranged")).toBe(0);
    expect(far({ weapon: "heartwoodBow" }, "ranged")).toBeGreaterThan(0);
    expect(far({ weapon: "heartwoodBow" }, "magic")).toBe(0);
    expect(dealt({ weapon: "heartwoodBow" }, 2500, { style: "ranged", away: 410 })).toBe(0);
  });

  it("a creature that is hit from that far comes for the player", () => {
    const world = wearing({ weapon: "heartwoodBow" });
    world.setStyle("a", "ranged");
    const npc = world.spawnNpcAt({ ...DUMMY, speed: 150 }, CENTER + 380, CENTER);
    world.aim("a", { x: CENTER + 380, y: CENTER });
    ticks(world, 2500);
    expect(pos(world, npc).x).toBeLessThan(CENTER + 150);
  });
});

describe("the Stormcaller Staff", () => {
  it("lets magic jump once to the closest second enemy, for 40%", () => {
    const run = (equipment: Equipment, style: "ranged" | "magic") => {
      const world = wearing(equipment);
      world.setStyle("a", style);
      const npcs = [[100, 0], [100, 60], [100, 130], [100, -120]].map(([x, y]) => world.spawnNpcAt(DUMMY, CENTER + x, CENTER + y));
      world.aim("a", { x: CENTER + 100, y: CENTER });
      world.aim("a", null);
      ticks(world, 1500);
      return npcs.map((id) => 10_000 - hp(world, id));
    };
    const [first, second, ...others] = run({ weapon: "stormcallerStaff" }, "magic");
    expect(first).toBeCloseTo(13);
    expect(second).toBeCloseTo(13 * 0.4);
    expect(others).toEqual([0, 0]);
    expect(run({}, "magic")[1]).toBe(0);
    expect(run({ weapon: "stormcallerStaff" }, "ranged")[1]).toBe(0);
  });
});

describe("the Borrowed Shell", () => {
  it("halves all damage for 5 seconds below a quarter of the health, once a minute", () => {
    const world = wearing({ chest: "borrowedShell" });
    const player = world.player("a")!;
    player.regenPercent = 0;
    const lose = (amount: number) => {
      const before = player.health;
      world.damage("a", amount);
      return before - player.health;
    };
    expect([lose(70), lose(10), lose(10)]).toEqual([70, 10, 5]);
    ticks(world, 5000);
    expect(lose(2)).toBe(2);
    ticks(world, 54_000);
    expect([lose(2), lose(2)]).toEqual([2, 2]);
    ticks(world, 1000);
    expect([lose(2), lose(2)]).toEqual([2, 1]);
  });
});

describe("the Time Stopper", () => {
  it("leaves 1 health, then nothing hurts for 2 seconds; the next deadly hit within 5 minutes kills", () => {
    const world = wearing({ ring: "timeStopper" });
    world.player("a")!.regenPercent = 0;
    world.damage("a", 1e6);
    expect(hp(world)).toBe(1);
    expect(world.stateOf("a").shielded).toBe(true);
    ticks(world, 1950);
    world.damage("a", 1e6);
    expect(hp(world)).toBe(1);
    ticks(world, 50);
    expect(world.stateOf("a").shielded).toBeUndefined();
    world.damage("a", 1e6);
    expect(world.hasBall("a")).toBe(false);
    expect(world.takePlayerDeaths()[0].progress.itemCooldowns!.timeStopper).toBe(298_000);
  });

  it("nothing hits or poisons who was saved", () => {
    const world = wearing({ ring: "timeStopper" });
    const toad = testNpcType("Swamp Toad", 10_000, 1000);
    world.spawnNpcAt({ ...toad, style: undefined }, CENTER + toad.radius + 11, CENTER);
    walking(world);
    ticks(world, 1500);
    expect(world.hasBall("a")).toBe(true);
  });
});

describe("the Ramhead Maul", () => {
  it("does 50% more with the first swing after 2 seconds without an attack", () => {
    const maul: Equipment = { weapon: "ramheadMaul" };
    expect(dealt(maul, 100, { rest: 1900 })).toBeCloseTo(10);
    expect(dealt(maul, 100, { rest: 2000 })).toBeCloseTo(15);
    expect(dealt({}, 100, { rest: 2000 })).toBeCloseTo(10);
    expect(dealt(maul, 1000, { rest: 2000, style: "ranged" })).toBeCloseTo(2.5);
  });
});

describe("the Rag Coat", () => {
  it("halves burning and poison", () => {
    const lost = (equipment: Equipment) => {
      const world = wearing(equipment);
      const player = world.player("a")!;
      player.burn = { damagePerSecond: 10, msLeft: 1000 };
      player.poison = [{ damagePerSecond: 6, msLeft: 1000 }];
      ticks(world, 1000);
      return 100 - player.health;
    };
    expect([lost({}), lost({ chest: "ragCoat" })].map(Math.round)).toEqual([16, 8]);
  });
});

describe("the Hollow Crown", () => {
  it("gives 3% more damage for every defeated creature, up to 15%, until 10 seconds after the last one", () => {
    const world = wearing({ head: "hollowCrown" });
    const kill = () => {
      const id = world.spawnNpcAt(DUMMY, CENTER + 300, CENTER);
      (world.places() as unknown as { id: string; foughtBy?: Set<string> }[]).find((b) => b.id === id)!.foughtBy = new Set(["a"]);
      world.damage(id, 1e6);
    };
    const swing = () => {
      const npc = world.spawnNpcAt(DUMMY, CENTER + 30, CENTER);
      world.aim("a", { x: CENTER + 30, y: CENTER });
      world.aim("a", null);
      ticks(world, 1000);
      const lost = 10_000 - hp(world, npc);
      world.damage(npc, 1); // it stays: take it away without a defeat
      world.player("a")!.styleXp!.melee.earth = 0;
      (world as unknown as { balls: Map<string, unknown> }).balls.delete(npc);
      return lost;
    };
    expect(swing()).toBeCloseTo(10);
    kill();
    expect(swing()).toBeCloseTo(10.3);
    for (let i = 0; i < 9; i++) kill();
    expect(swing()).toBeCloseTo(11.5);
    ticks(world, 9000);
    expect(swing()).toBeCloseTo(10);
  });
});

describe("the Crawler Boots", () => {
  const snow = mapFromRows(Array.from({ length: 100 }, (_, y) => (y === 50 ? "n".repeat(50) + "P" + "n".repeat(49) : "n".repeat(100))));
  it("nothing slows the player: not the floor, creatures or water", () => {
    const speed = (equipment: Equipment) => {
      const world = wearing(equipment, "earth", snow);
      const player = world.player("a")!;
      player.x -= 40; // off the spawn
      player.footing = 0.7;
      const wraith = testNpcType("Frost Wraith", 10_000, 0);
      world.spawnNpcAt({ ...wraith, speed: 0 }, player.x, player.y + 60);
      walking(world);
      ticks(world, 100);
      return { factor: world.stateOf("a").speedFactor, slowed: world.stateOf("a").slowed };
    };
    expect(speed({}).factor).toBeCloseTo(0.7 * 0.7 * 0.5);
    expect(speed({}).slowed).toBe(true);
    expect(speed({ feet: "crawlerBoots" })).toEqual({ factor: 1, slowed: undefined });
  });

  it("nothing freezes or stuns the player, but its own shooting still slows it", () => {
    const world = wearing({ feet: "crawlerBoots" });
    const yeti = testNpcType("Yeti", 10_000, 10);
    world.spawnNpcAt(yeti, CENTER + yeti.radius + 11, CENTER);
    walking(world);
    ticks(world, 200);
    expect(hp(world)).toBeLessThan(100);
    expect(world.stateOf("a").frozen).toBe(false);
    world.setStyle("a", "ranged");
    world.aim("a", { x: CENTER, y: CENTER - 100 });
    expect(world.stateOf("a").speedFactor).toBeCloseTo(1 - SHOOTING_SLOW_PERCENT / 100);
  });
});

describe("the Winter Feather", () => {
  it("makes a creature that a ranged hit touches 20% slower for 2 seconds, but not a boss", () => {
    const walked = (name: string, equipment: Equipment) => {
      const world = wearing(equipment);
      world.setStyle("a", "ranged");
      const npc = world.spawnNpcAt({ ...DUMMY, name, speed: 100, leashRange: 2000 }, CENTER + 250, CENTER);
      world.aim("a", { x: CENTER + 250, y: CENTER });
      world.aim("a", null);
      ticks(world, 500);
      const from = pos(world, npc).x;
      const slowed = world.stateOf(npc).slowed;
      ticks(world, 1000);
      return [Math.round(from - pos(world, npc).x), slowed];
    };
    expect(walked("Goblin", {})).toEqual([100, undefined]);
    expect(walked("Goblin", { amulet: "winterFeather" })).toEqual([80, true]);
    expect(walked("Dragon", { amulet: "winterFeather" })).toEqual([100, undefined]);
  });
});

describe("what bosses leave", () => {
  const told: { id: string; event: JobEvent }[] = [];
  const world = (...randoms: number[]) => ({ random: () => randoms.shift() ?? 0, tell: (id: string, event: JobEvent) => void told.push({ id, event }) });

  it("goes to a random one of who fought it, with the chance of the boss", () => {
    const players = ["a", "b"].map((id) => Object.assign(testPlayer(id, 0, 0), { inventory: emptyInventory() }));
    dropBossItem(world(1 / 200), "Dragon", BOSS_DROPS.Dragon, players);
    expect(told).toEqual([]);
    dropBossItem(world(0.0049, 0.6), "Dragon", BOSS_DROPS.Dragon, players);
    expect(players.map((p) => p.inventory[0])).toEqual([null, "tomeOfFire"]);
    expect(told).toEqual([{ id: "b", event: { type: "questNews", text: "The Dragon dropped a Tome of Fire." } }]);
  });

  it("every boss leaves something else", () => {
    const items = [...Object.values(BOSS_DROPS), ...SKELETON_DROPS].map((d) => d.item);
    expect(new Set(items).size).toBe(11);
    expect(SKELETON_DROPS).toHaveLength(SKELETONS.length);
  });

  it("a solo boss leaves its item when it is beaten, and every skeleton its own", () => {
    const won = (choice: ConstructorParameters<typeof SoloArena>[0]) => {
      for (let seed = 1; seed < 200; seed++) {
        const solo = new SoloArena(choice, { seed });
        (solo.battle as unknown as { win(text: string): void }).win("Won.");
        const item = solo.player!.inventory!.find((i) => i);
        if (item) return item;
      }
      return null;
    };
    expect((["hermit", "wire", "hour"] as const).map((boss) => won({ boss }))).toEqual(["borrowedShell", "stormcallerStaff", "timeStopper"]);
    expect(SKELETONS.map((_, skeleton) => won({ boss: "bones", skeleton, levels: [20, 20, 20, 20] }))).toEqual(["ramheadMaul", "ragCoat", "hollowCrown", "crawlerBoots", "winterFeather"]);
  });
});

describe("balanced levels in the arena", () => {
  it("turn all boss items off", () => {
    const world = wearing({ feet: "crawlerBoots", ring: "timeStopper" });
    const player = world.player("a")!;
    player.balanced = true;
    player.footing = 0.5;
    expect(world.stateOf("a").speedFactor).toBe(0.5);
    world.damage("a", 1e6);
    expect(world.hasBall("a")).toBe(false);
  });
});
