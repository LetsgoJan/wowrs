import { describe, expect, it } from "vitest";
import { TICK_MS, tileCenter, walledTiles, type NpcType } from "@prymoris/shared";
import { GOBLIN, mapFromRows } from "./testBalls";
import { EARTH_RANDOM, attack, FULL, hp, testWorld, walking } from "./testWorld";
import type { World } from "./world";

/**
 * A small walled town: a wooden wall around tiles 3-11 (columns) and 2-8 (rows), with a gate of 5 tiles in its east side
 * (column 12, rows 3-7). Ground inside and outside, so only the wall and the gate keep NPCs out.
 */
const rows = Array.from({ length: 11 }, (_, y) =>
  Array.from({ length: 30 }, (_, x) => {
    if (x === 7 && y === 5) return "P";
    if (x === 12 && y >= 3 && y <= 7) return "Π";
    const onWall = (x === 2 || x === 12) && y >= 1 && y <= 9 ? true : (y === 1 || y === 9) && x >= 2 && x <= 12;
    return onWall ? "|" : "g";
  }).join(""),
);
const TOWN = mapFromRows(rows);
const GATE_X = tileCenter(12);
const GATE_Y = tileCenter(5);

/** A Goblin that does not move and does nothing back, with lots of health. */
const DUMMY: NpcType = { ...GOBLIN, speed: 0, stats: { ...GOBLIN.stats, maxHealth: 10_000, attack: 0, regenPercent: 0 } };

const health = (world: World, id: string) => world.snapshot().find((b) => b.id === id)!.health;
const ticks = (world: World, ms: number) => {
  for (let t = 0; t < ms; t += TICK_MS) world.tick(TICK_MS);
};
function town() {
  const world = testWorld(EARTH_RANDOM, TOWN);
  world.addPlayer("a", "Alice");
  return world;
}
function moveTo(world: World, x: number, y: number) {
  const me = world.takePlayer("a")!;
  me.x = x;
  me.y = y;
  world.putPlayer(me);
}

describe("World: the gates of the town", () => {
  it("the wall with its gate closes the town", () => {
    const walled = walledTiles(TOWN)!;
    const inside = (x: number, y: number) => walled[y * TOWN.width + x] === 1;
    expect([inside(7, 5), inside(12, 5), inside(13, 5), inside(1, 5)]).toEqual([true, true, false, false]);
  });

  it("players walk through a gate", () => {
    const world = town();
    moveTo(world, tileCenter(10), GATE_Y);
    // One input per tick, like a client that holds the key.
    for (let seq = 1; seq <= 1000 / TICK_MS; seq++) {
      world.setInput("a", { up: false, down: false, left: false, right: true }, seq);
      world.tick(TICK_MS);
    }
    expect(world.snapshot().find((b) => b.id === "a")!.x).toBeGreaterThan(tileCenter(14));
  });

  it("keeps out NPCs, also those that walk on every terrain", () => {
    const world = town();
    moveTo(world, tileCenter(9), GATE_Y);
    walking(world);
    for (const race of [undefined, "seaMonster"] as const) {
      const npc = world.spawnNpcAt({ ...GOBLIN, race, aggroRange: 300, stats: { ...GOBLIN.stats, maxHealth: 10_000 } }, tileCenter(18), GATE_Y);
      ticks(world, 3000);
      const goblin = world.snapshot().find((b) => b.id === npc)!;
      expect(goblin.x).toBeGreaterThan(tileCenter(13) - 1);
    }
  });

  it("stops the projectiles of players and of NPCs", () => {
    const world = town();
    moveTo(world, tileCenter(9), GATE_Y);
    walking(world);
    world.setStyle("a", "ranged");
    const npc = world.spawnNpcAt({ ...DUMMY, style: "ranged", aggroRange: 300, stats: { ...DUMMY.stats, attack: 10 } }, tileCenter(16), GATE_Y);
    world.aim("a", { x: tileCenter(16), y: GATE_Y });
    world.tick(TICK_MS);
    const [shot] = world.takeProjectileEvents().projectiles;
    expect(shot.x + shot.dx * shot.reach).toBeLessThan(GATE_X); // where its middle comes on the gate
    ticks(world, 2000);
    expect(health(world, npc)).toBe(10_000);
    expect(hp(world)).toBe(FULL);
  });

  it("a player in the town never hurts an NPC outside: not with a swing from the gate", () => {
    const world = town();
    // On the gate, touching a Goblin just outside it.
    moveTo(world, GATE_X, GATE_Y);
    attack(world, GATE_X + 15, GATE_Y);
    const npc = world.spawnNpcAt({ ...DUMMY, stats: { ...DUMMY.stats, attack: 10 } }, GATE_X + 15, GATE_Y);
    ticks(world, 1000);
    expect(health(world, npc)).toBe(10_000);
    expect(hp(world)).toBeLessThan(FULL); // it does fight back
  });

  it("a player in the town never hurts an NPC outside: not with a projectile shot before it came in", () => {
    const world = town();
    moveTo(world, tileCenter(14), GATE_Y);
    world.setStyle("a", "magic");
    const npc = world.spawnNpcAt(DUMMY, tileCenter(28), GATE_Y);
    world.aim("a", { x: tileCenter(28), y: GATE_Y });
    world.tick(TICK_MS); // shot: 140 units at 300 a second
    world.aim("a", null);
    moveTo(world, tileCenter(10), GATE_Y);
    ticks(world, 1000);
    expect(health(world, npc)).toBe(10_000);
  });

  it("outside the town players fight as usual", () => {
    const world = town();
    moveTo(world, tileCenter(15), GATE_Y);
    attack(world, tileCenter(15) + 15, GATE_Y);
    const npc = world.spawnNpcAt(DUMMY, tileCenter(15) + 15, GATE_Y);
    ticks(world, 1000);
    expect(health(world, npc)).toBeLessThan(10_000);
  });
});
