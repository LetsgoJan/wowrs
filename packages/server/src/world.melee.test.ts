import { describe, expect, it } from "vitest";
import { BALL_RADIUS, MELEE_RANGE, TICK_MS, tileCenter, type Element, type Equipment, type NpcType } from "@prymoris/shared";
import { GOBLIN, mapFromRows, testNpcType } from "./testBalls";
import { CENTER, EARTH_RANDOM, FULL, chooseSpell, hp, testWorld, walking, worldWithEarthPlayer } from "./testWorld";
import type { Ball } from "./ball";
import type { World } from "./world";

/** A Goblin that stands still and does nothing back, with lots of health. */
const DUMMY: NpcType = { ...GOBLIN, speed: 0, stats: { ...GOBLIN.stats, maxHealth: 10_000, attack: 0, regenPercent: 0 } };
/** An earth NPC (no elemental bonus against an earth player) of this kind that stands still, with this attack. */
const still = (name: string, attack: number, changes: Partial<NpcType> = {}): NpcType => {
  const type = testNpcType(name, 10_000, attack, changes);
  return { ...type, element: "earth", speed: 0 };
};

const taken = (world: World, id: string) => 10_000 - hp(world, id);
const ticks = (world: World, ms: number) => {
  for (let t = 0; t < ms; t += TICK_MS) world.tick(TICK_MS);
};
describe("World: melee swings of players", () => {
  it("a click is one swing with the full attack, also when the button is let go before the next tick", () => {
    const world = worldWithEarthPlayer();
    const npc = world.spawnNpcAt(DUMMY, CENTER + 30, CENTER);
    world.aim("a", { x: CENTER + 200, y: CENTER });
    world.aim("a", null);
    ticks(world, 3000);
    expect(taken(world, npc)).toBeCloseTo(10);
  });

  it("holding the button swings exactly once a second", () => {
    const world = worldWithEarthPlayer();
    const npc = world.spawnNpcAt(DUMMY, CENTER + 30, CENTER);
    world.aim("a", { x: CENTER + 30, y: CENTER });
    const at: number[] = [];
    for (let t = 0; t < 2500; t += TICK_MS) {
      const before = taken(world, npc);
      world.tick(TICK_MS);
      if (taken(world, npc) > before) at.push(t);
    }
    expect(at).toEqual([0, 1000, 2000]);
  });

  it("clicking faster does not swing faster", () => {
    const world = worldWithEarthPlayer();
    world.spawnNpcAt(DUMMY, CENTER + 30, CENTER);
    let swings = 0;
    for (let t = 0; t < 3000; t += TICK_MS) {
      world.aim("a", { x: CENTER + 30, y: CENTER });
      world.aim("a", null);
      world.tick(TICK_MS);
      swings += world.takeSwings().filter((s) => s.id === "a").length;
    }
    expect(swings).toBe(3);
  });

  it("only hits in the direction of the mouse, up to 40 units from its middle", () => {
    const hit = (dx: number, dy: number) => {
      const world = worldWithEarthPlayer();
      const npc = world.spawnNpcAt(DUMMY, CENTER + dx, CENTER + dy);
      world.aim("a", { x: CENTER + 1, y: CENTER });
      world.tick(TICK_MS);
      return taken(world, npc) > 0;
    };
    const edge = MELEE_RANGE + GOBLIN.radius;
    expect([hit(edge - 0.1, 0), hit(edge + 0.1, 0)]).toEqual([true, false]);
    expect([hit(-20, 0), hit(0, 20), hit(0, -20)]).toEqual([false, false, false]);
  });

  /** What every NPC takes of one swing to the right, with NPCs at these places (from the player). */
  const swing = (places: [dx: number, dy: number, type?: NpcType][], prepare: (world: World, ids: string[]) => void = () => {}) => {
    const world = worldWithEarthPlayer();
    const ids = places.map(([dx, dy, type = DUMMY]) => world.spawnNpcAt(type, CENTER + dx, CENTER + dy));
    prepare(world, ids);
    world.aim("a", { x: CENTER + 35, y: CENTER });
    world.tick(TICK_MS);
    return ids.map((id) => Math.round(taken(world, id) * 100) / 100);
  };

  it("does less to everybody in the fan the more it hits: 85% each for two, 70% for three, 60% for four or more", () => {
    expect(swing([[30, 0]])).toEqual([10]);
    expect(swing([[35, -9], [35, 9]])).toEqual([8.5, 8.5]);
    expect(swing([[35, -9], [35, 9], [30, 0]])).toEqual([7, 7, 7]);
    expect(swing([[35, -9], [35, 9], [30, 0], [35, 0]])).toEqual([6, 6, 6, 6]);
    expect(swing([[35, -9], [35, 9], [30, 0], [35, 0], [25, 0]])).toEqual([6, 6, 6, 6, 6]);
  });

  it("who it does not hurt does not count: outside the fan, a friendly one or one that cannot be hurt now", () => {
    expect(swing([[30, 0], [-30, 0], [0, 40]])).toEqual([10, 0, 0]);
    const balls = (world: World) => (world as unknown as { balls: Map<string, Ball> }).balls;
    expect(swing([[30, 0], [35, 5]], (world, ids) => void (balls(world).get(ids[1])!.friendly = true))).toEqual([10, 0]);
    expect(swing([[30, 0], [35, 5]], (world, ids) => void (balls(world).get(ids[1])!.shielded = true))).toEqual([10, 0]);
    expect(swing([[30, 0], [35, 5]], (world, ids) => void (balls(world).get(ids[1])!.ward = { factor: () => 0 }))).toEqual([10, 0]);
  });

  it("touching does no damage, to nobody", () => {
    const world = worldWithEarthPlayer();
    const npc = world.spawnNpcAt(GOBLIN, CENTER + BALL_RADIUS + GOBLIN.radius, CENTER);
    ticks(world, 3000);
    expect([hp(world), hp(world, npc)]).toEqual([FULL, GOBLIN.stats.maxHealth]);
  });

  it("does not slow the player down", () => {
    const world = worldWithEarthPlayer();
    world.aim("a", { x: CENTER + 30, y: CENTER });
    ticks(world, 200);
    expect(world.snapshot()[0].speedFactor).toBe(1);
  });

  it("stops a recall", () => {
    const world = worldWithEarthPlayer();
    world.startRecall("a");
    world.tick(TICK_MS);
    expect(world.snapshot()[0].recall).toBeDefined();
    world.aim("a", { x: CENTER + 30, y: CENTER });
    world.tick(TICK_MS);
    expect(world.snapshot()[0].recall).toBeUndefined();
  });

  it("a wall stops it", () => {
    const hit = (wall: string) => {
      const map = mapFromRows(Array.from({ length: 20 }, (_, y) => "g".repeat(11) + wall + (y === 0 ? "P" : "g") + "g".repeat(7)));
      const world = testWorld(EARTH_RANDOM, map);
      world.addPlayer("a", "Alice");
      const a = world.takePlayer("a")!;
      Object.assign(a, { x: tileCenter(9), y: tileCenter(10) });
      world.putPlayer(a);
      const npc = world.spawnNpcAt(DUMMY, tileCenter(13), tileCenter(10));
      world.aim("a", { x: tileCenter(13), y: tileCenter(10) });
      world.tick(TICK_MS);
      return taken(world, npc) > 0;
    };
    expect([hit("g"), hit("r")]).toEqual([true, false]);
  });

  it("the talisman of its element adds 10%", () => {
    const dealt = (element: Element, equipment: Equipment) => {
      const world = worldWithEarthPlayer();
      chooseSpell(world, "a", element);
      const a = world.takePlayer("a")!;
      a.equipment = equipment;
      world.putPlayer(a);
      const npc = world.spawnNpcAt({ ...DUMMY, element }, CENTER + 30, CENTER);
      world.aim("a", { x: CENTER + 30, y: CENTER });
      world.tick(TICK_MS);
      return taken(world, npc);
    };
    expect(dealt("water", { amulet: "waterTalisman" })).toBeCloseTo(11);
    expect(dealt("water", {})).toBeCloseTo(10);
    expect(dealt("earth", { amulet: "waterTalisman" })).toBeCloseTo(10);
    expect(dealt("fire", { amulet: "fireTalisman" })).toBeCloseTo(11);
  });

  it("is told to the clients: who, where to and when", () => {
    const world = worldWithEarthPlayer();
    world.aim("a", { x: CENTER, y: CENTER + 5 });
    world.tick(TICK_MS);
    expect(world.takeSwings()).toEqual([{ id: "a", element: "earth", x: CENTER, y: CENTER, angle: Math.PI / 2, range: MELEE_RANGE, at: 0 }]);
    expect(world.takeSwings()).toEqual([]);
  });

  it("tells the clients the damage it did: only the health that was left", () => {
    const world = worldWithEarthPlayer();
    const npc = world.spawnNpcAt({ ...DUMMY, element: "earth", stats: { ...DUMMY.stats, maxHealth: 13 } }, CENTER + 30, CENTER);
    world.aim("a", { x: CENTER + 30, y: CENTER });
    for (let t = 0; t <= 1000; t += TICK_MS) world.tick(TICK_MS);
    const damage = world.takeDamage();
    expect(damage.map((d) => [d.id, d.at])).toEqual([[npc, TICK_MS], [npc, 1000 + TICK_MS]]);
    expect(damage[0].amount).toBeCloseTo(10);
    expect(damage[1].amount).toBeCloseTo(3);
  });
});

describe("World: melee swings of NPCs", () => {
  /** When (ms) and how much the player was hurt by an NPC of this type, that starts to chase it right away. */
  function hurts(type: NpcType, ms: number, x = CENTER + 30, setup: (world: World) => void = () => {}): [number, number][] {
    const world = worldWithEarthPlayer();
    setup(world);
    walking(world);
    world.spawnNpcAt(type, x, CENTER);
    const out: [number, number][] = [];
    for (let t = 0; t < ms; t += TICK_MS) {
      world.debug.heal("a");
      const before = hp(world);
      world.tick(TICK_MS);
      if (hp(world) < before) out.push([t, Math.round((before - hp(world)) * 100) / 100]);
    }
    return out;
  }

  it("swing at who they chase once a second, with their attack", () => {
    expect(hurts(still("Goblin", 5, { style: undefined }), 2500)).toEqual([[0, 5], [1000, 5], [2000, 5]]);
  });

  it("reach 30 units beyond their edge, like a player", () => {
    const type = still("Goblin", 5, { style: undefined });
    const reach = type.radius + 30 + BALL_RADIUS;
    expect([hurts(type, 100, CENTER + reach - 0.1).length, hurts(type, 100, CENTER + reach + 0.1).length]).toEqual([1, 0]);
  });

  it("Gollums give a heavy hit every 3 seconds", () => {
    expect(hurts(still("Gollum", 60), 7000)).toEqual([[0, 60], [3000, 60], [6000, 60]]);
  });

  it("Sharks deal 75% more to a player below half its health", () => {
    const world = worldWithEarthPlayer();
    world.damage("a", FULL / 2 + 1);
    walking(world);
    world.spawnNpcAt(still("Shark", 10), CENTER + 30, CENTER);
    const before = hp(world);
    world.tick(TICK_MS);
    expect(before - hp(world)).toBeCloseTo(17.5);
  });

  it("elemental armour takes off damage as 100 / (100 + armour)", () => {
    const worn = (world: World) => {
      const a = world.takePlayer("a")!;
      a.equipment = { head: "earthHelmet", chest: "earthArmour" };
      world.putPlayer(a);
    };
    expect(hurts(still("Gollum", 50), 100, CENTER + 30, worn)[0][1]).toBeCloseTo(50 / 1.02);
  });

  it("the Hydra swings all around: everybody near it takes its full attack; others only hit in front of them", () => {
    const hurtBoth = (name: string) => {
      const world = worldWithEarthPlayer();
      const type = still(name, 20);
      world.addPlayer("b", "Bob");
      chooseSpell(world, "b", "earth");
      const b = world.takePlayer("b")!;
      b.x = CENTER + 2 * (type.radius + BALL_RADIUS);
      world.putPlayer(b);
      for (const id of ["a", "b"]) walking(world, id);
      world.spawnNpcAt(type, CENTER + type.radius + BALL_RADIUS, CENTER);
      world.tick(TICK_MS);
      return ["a", "b"].filter((id) => hp(world, id) < FULL).length;
    };
    expect([hurtBoth("Hydra"), hurtBoth("Gollum")]).toEqual([2, 1]);
  });

  it("a frozen player does not swing", () => {
    const world = worldWithEarthPlayer();
    const yeti = world.spawnNpcAt(still("Yeti", 20), CENTER + 30, CENTER);
    walking(world);
    world.tick(TICK_MS); // hit and frozen
    world.aim("a", { x: CENTER + 30, y: CENTER });
    ticks(world, 1500);
    expect(taken(world, yeti)).toBe(0);
    world.tick(TICK_MS);
    expect(taken(world, yeti)).toBeGreaterThan(0);
  });
});
