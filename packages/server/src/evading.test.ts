import { describe, expect, it } from "vitest";
import { TICK_MS, tileCenter, type NpcType } from "@wowrs/shared";
import type { Ball } from "./ball";
import { CHEESE_DISTANCE, CHEESE_MS, watchCheese } from "./npcBehaviour";
import { GOBLIN, mapFromRows, openMap, testNpc } from "./testBalls";
import { CENTER, attack, EARTH_RANDOM, testWorld, walking, worldWithEarthPlayer } from "./testWorld";
import type { World } from "./world";

const MAP = openMap(50);

/** Runs watchCheese for `ms`, every tick with the NPC hurt and/or dealing damage, and moving `step` units to the right. */
function cheese(npc: Ball, ms: number, { hurt = true, dealt = false, step = 0 } = {}): boolean {
  let started = false;
  for (let t = 0; t < ms; t += TICK_MS) {
    npc.x += step;
    npc.brain!.hurt = hurt;
    npc.brain!.dealt = dealt;
    started = watchCheese(npc, npc.brain!, TICK_MS) || started;
  }
  return started;
}

describe("an NPC that is cheesed", () => {
  it("evades after 3 seconds of taking damage while it deals none and hardly moves", () => {
    const npc = testNpc("n", 200, 200, MAP);
    npc.brain!.mode = "chasing";
    npc.brain!.targetId = "a";
    expect(cheese(npc, CHEESE_MS)).toBe(false);
    expect(cheese(npc, TICK_MS)).toBe(true);
    expect(npc.evading).toBe(true);
    expect([npc.brain!.mode, npc.brain!.targetId]).toEqual(["returning", null]);
  });

  it("does not evade when it deals damage, or moves 30 units", () => {
    const fighting = testNpc("n", 200, 200, MAP);
    expect(cheese(fighting, 2 * CHEESE_MS, { dealt: true })).toBe(false);
    const walking = testNpc("n", 200, 200, MAP);
    // 30 units in less than 3 seconds.
    expect(cheese(walking, 2 * CHEESE_MS, { step: (CHEESE_DISTANCE / CHEESE_MS) * TICK_MS * 1.1 })).toBe(false);
    // Slower than that: it is cheesed.
    const slow = testNpc("n", 200, 200, MAP);
    expect(cheese(slow, CHEESE_MS + TICK_MS, { step: (CHEESE_DISTANCE / CHEESE_MS) * TICK_MS * 0.5 })).toBe(true);
  });

  it("starts counting at the first damage, and dealing damage starts it all over", () => {
    const npc = testNpc("n", 200, 200, MAP);
    expect(cheese(npc, CHEESE_MS, { hurt: false })).toBe(false); // nobody hurts it
    cheese(npc, CHEESE_MS - 500);
    cheese(npc, TICK_MS, { dealt: true });
    expect(cheese(npc, CHEESE_MS - 500)).toBe(false);
  });
});

/** A Goblin that does nothing back: no attack, lots of health, no regeneration (the test Goblin fights in melee). */
const HARMLESS: NpcType = { ...GOBLIN, stats: { ...GOBLIN.stats, maxHealth: 10_000, attack: 0, regenPercent: 0 } };
const health = (world: World, id: string) => world.snapshot().find((b) => b.id === id)!.health;
const evading = (world: World, id: string) => world.snapshot().find((b) => b.id === id)!.evading === true;
const ticks = (world: World, ms: number) => {
  for (let t = 0; t < ms; t += TICK_MS) world.tick(TICK_MS);
};

describe("World: evading", () => {
  it("a player that shoots an NPC that cannot come and does no damage: it evades home, and is whole again there", () => {
    const world = worldWithEarthPlayer();
    world.setStyle("a", "ranged");
    // It cannot walk: it is cheesed where it stands, which is its home.
    const npc = world.spawnNpcAt({ ...HARMLESS, speed: 0 }, CENTER + 150, CENTER);
    world.aim("a", { x: CENTER + 150, y: CENTER });
    ticks(world, CHEESE_MS - 500);
    const hurt = health(world, npc);
    expect(hurt).toBeLessThan(10_000);
    ticks(world, 1000);
    // It was whole again (and is shot again since).
    expect(health(world, npc)).toBeGreaterThan(hurt);
  });

  it("cannot be hurt while it evades, and is put at home when it is stuck on the way", () => {
    // A wall of rock between its home (left) and where it is cheesed (right).
    const rows = Array.from({ length: 30 }, () => "g".repeat(14) + "rr" + "g".repeat(14));
    rows[15] = "g".repeat(20) + "P" + "g".repeat(9);
    const world = testWorld(EARTH_RANDOM, mapFromRows(rows));
    world.addPlayer("a", "Alice");
    walking(world);
    world.setStyle("a", "ranged");
    const npc = world.spawnNpcAt(HARMLESS, tileCenter(5), tileCenter(15));
    const ball = (world as unknown as { balls: Map<string, Ball> }).balls.get(npc)!;
    // Cheesed: on the right of the wall, held still.
    ball.x = tileCenter(24);
    ball.brain!.speed = 0;
    world.aim("a", { x: tileCenter(24), y: tileCenter(15) });
    ticks(world, CHEESE_MS + 200);
    expect(evading(world, npc)).toBe(true);
    const hurt = health(world, npc);
    ticks(world, 500);
    expect(health(world, npc)).toBe(hurt); // the projectiles fly through it
    // It walks home, into the wall, and is stuck there: it is put at home.
    ball.brain!.speed = GOBLIN.speed;
    world.aim("a", null);
    ticks(world, 3000);
    const home = world.snapshot().find((b) => b.id === npc)!;
    expect([home.x, home.y]).toEqual([tileCenter(5), tileCenter(15)]);
    expect([home.health, evading(world, npc)]).toEqual([10_000, false]);
  });

  it("an NPC that shoots with a clear shot never evades, also when its shots do no damage (the player dodges)", () => {
    const world = worldWithEarthPlayer();
    world.setStyle("a", "ranged");
    // A shooting Goblin that cannot walk, whose shots do nothing: as if the player dodged every one.
    const npc = world.spawnNpcAt({ ...HARMLESS, speed: 0, style: "ranged" }, CENTER + 150, CENTER);
    world.aim("a", { x: CENTER + 150, y: CENTER });
    let lowest = 10_000;
    for (let t = 0; t < 2 * CHEESE_MS; t += TICK_MS) {
      world.tick(TICK_MS);
      expect(evading(world, npc)).toBe(false);
      lowest = Math.min(lowest, health(world, npc));
      expect(health(world, npc)).toBe(lowest); // never whole again
    }
    expect(lowest).toBeLessThan(10_000);
  });

  it("a player that fights an NPC that deals damage never makes it evade", () => {
    const world = worldWithEarthPlayer();
    attack(world, CENTER + 18);
    const npc = world.spawnNpcAt({ ...GOBLIN, speed: 0, stats: { ...GOBLIN.stats, maxHealth: 100_000, attack: 1 } }, CENTER + 18, CENTER);
    ticks(world, 2 * CHEESE_MS);
    expect(health(world, npc)).toBeLessThan(100_000);
    expect(evading(world, npc)).toBe(false);
  });
});
