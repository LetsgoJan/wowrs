import { describe, expect, it } from "vitest";
import { NO_INPUT, NPC_TYPES, PROJECTILES, TICK_MS, tileCenter, type NpcType } from "@prymoris/shared";
import { Projectiles } from "./shooting";
import { GOBLIN, mapFromRows, testGoblin, testPlayer } from "./testBalls";
import { holdKeys } from "./testKeys";
import { CENTER, EARTH_RANDOM, FULL, hp, pos, testWorld, walking, worldWithEarthPlayer } from "./testWorld";
import type { World } from "./world";

/** A melee Goblin that does nothing back: it does not move, no attack, lots of health, no regeneration. */
const DUMMY: NpcType = { ...GOBLIN, speed: 0, stats: { ...GOBLIN.stats, maxHealth: 10_000, attack: 0, regenPercent: 0 } };

const health = (world: World, id: string) => world.snapshot().find((b) => b.id === id)!.health;
const ticks = (world: World, ms: number) => {
  for (let t = 0; t < ms; t += TICK_MS) world.tick(TICK_MS);
};

/** An earth player "a" in the center, in `style`, holding the mouse button on an NPC 150 units to the right. */
function shooter(style: "ranged" | "magic", type: NpcType = DUMMY) {
  const world = worldWithEarthPlayer();
  world.setStyle("a", style);
  const npc = world.spawnNpcAt(type, CENTER + 150, CENTER);
  world.aim("a", { x: CENTER + 150, y: CENTER });
  return { world, npc };
}

describe("World: shooting with ranged and magic", () => {
  it("ranged shoots 4 projectiles a second, each 1/4 of the attack: as much damage per second as melee", () => {
    const { world, npc } = shooter("ranged");
    ticks(world, 2000);
    // 8 shots of 10 x 0.25; the last ones are still on their way (150 units take 0.2 s).
    const dealt = 10_000 - health(world, npc);
    expect(dealt).toBeGreaterThanOrEqual(6 * 2.5);
    expect(dealt).toBeLessThanOrEqual(8 * 2.5);
    expect(dealt % 2.5).toBeCloseTo(0);
  });

  it("magic shoots 1 slow projectile a second with the whole attack", () => {
    const { world, npc } = shooter("magic");
    ticks(world, 400); // 150 units at 300 a second: not there yet
    expect(health(world, npc)).toBe(10_000);
    ticks(world, 200);
    expect(health(world, npc)).toBeCloseTo(10_000 - 10 * 1.3); // magic deals 30% more to melee
  });

  it.each(["ranged", "magic"] as const)("%s: a quick click is one shot, also when the button is let go before the next tick", (style) => {
    const { world, npc } = shooter(style);
    world.aim("a", null);
    ticks(world, 2000);
    const one = 10_000 - health(world, npc);
    expect(one).toBeCloseTo(style === "ranged" ? 10 / 4 : 10 * 1.3);
    ticks(world, 1000);
    expect(10_000 - health(world, npc)).toBeCloseTo(one);
  });

  it("gives XP to the element in the style of the projectile", () => {
    const { world } = shooter("ranged");
    ticks(world, 1000);
    const xp = world.progress("a")!.styleXp;
    expect(xp.ranged.earth).toBeGreaterThan(0);
    expect(xp.melee.earth).toBe(0);
  });

  it("melee does not shoot", () => {
    const world = worldWithEarthPlayer();
    const npc = world.spawnNpcAt(DUMMY, CENTER + 150, CENTER);
    world.aim("a", { x: CENTER + 150, y: CENTER });
    ticks(world, 1000);
    expect(health(world, npc)).toBe(10_000);
    expect(world.takeProjectileEvents().projectiles).toEqual([]);
  });

  it("tells who shot a projectile only for a player, and not when it jumps on", () => {
    const map = mapFromRows(["gggggggggP"]);
    const projectiles = new Projectiles();
    const [player, npc, other] = [testPlayer("p", 0, 0), testGoblin("n", 40, 0), testGoblin("m", 80, 0)];
    const shot = projectiles.fire(player, "magic", 40, 0, 0, 1, map, [])!;
    projectiles.fire(npc, "magic", 0, 0, 0, 1, map, []);
    projectiles.jump(shot, npc, other, 100, 1, map, []);
    expect(projectiles.takeEvents().projectiles.map((s) => s.by)).toEqual(["p", undefined, undefined]);
  });

  it("hits an NPC that walks through the line of fire just when the projectile comes by, not where it is after the tick", () => {
    // The projectile (700 a second) gets to the NPC in the middle of a tick, in which the NPC walks sideways.
    const hits = (fromY: number, toY: number) => {
      const npc = testGoblin("n", 25, toY);
      npc.tickStart = { x: 25, y: fromY };
      const projectiles = new Projectiles();
      projectiles.fire(testPlayer("p", 0, 0), "ranged", 25, 0, 0, 1, mapFromRows(["gggggggggP"]), []);
      return projectiles.tick(0, TICK_MS, [npc], () => true).length;
    };
    expect(hits(-20, 20)).toBe(1); // in the way halfway the tick, past it at the end
    expect(hits(55, 5)).toBe(0); // only in the way when the projectile is gone by
  });

  it("knows where everybody was when the tick began, and does not send it", () => {
    const world = worldWithEarthPlayer();
    holdKeys(world, "a", { ...NO_INPUT, right: true });
    ticks(world, 500);
    const before = pos(world);
    world.tick(TICK_MS);
    expect(pos(world).x).toBeGreaterThan(before.x);
    expect(world.player("a")!.tickStart).toEqual(before);
    expect(world.snapshot().some((b) => "tickStart" in b)).toBe(false);
  });

  it("stops when the mouse button is let go", () => {
    const { world } = shooter("ranged");
    ticks(world, 500);
    world.aim("a", null);
    world.takeProjectileEvents();
    ticks(world, 1000);
    expect(world.takeProjectileEvents().projectiles).toEqual([]);
  });

  it("a melee NPC fights a ranged or magic player that does not shoot", () => {
    const world = worldWithEarthPlayer();
    world.setStyle("a", "magic");
    walking(world);
    const npc = world.spawnNpcAt({ ...GOBLIN, stats: { ...GOBLIN.stats, regenPercent: 0 } }, CENTER + 18, CENTER);
    ticks(world, 1000);
    expect(health(world, npc)).toBe(GOBLIN.stats.maxHealth);
    expect(hp(world)).toBeLessThan(FULL);
  });

  it("walks 30% slower while shooting", () => {
    const { world } = shooter("ranged");
    world.tick(TICK_MS);
    expect(world.snapshot().find((b) => b.id === "a")!.speedFactor).toBeCloseTo(0.7);
    world.aim("a", null);
    world.tick(TICK_MS);
    expect(world.snapshot().find((b) => b.id === "a")!.speedFactor).toBeCloseTo(1);
  });

  it("melee deals 30% more to ranged, ranged to magic, magic to melee", () => {
    const { world, npc } = shooter("ranged", { ...DUMMY, style: "magic" }); // a magic NPC that does not shoot back (no attack)
    ticks(world, 1000);
    const dealt = 10_000 - health(world, npc);
    expect(dealt % (2.5 * 1.3)).toBeCloseTo(0);
    expect(dealt).toBeGreaterThan(0);
  });

  it("projectiles fly no further than their range, and walls stop them", () => {
    const far = shooter("magic");
    far.world.aim("a", { x: CENTER + 1000, y: CENTER });
    const shot = (far.world.takeProjectileEvents(), ticks(far.world, 100), far.world.takeProjectileEvents().projectiles[0]);
    expect(shot.reach).toBeCloseTo(PROJECTILES.magic.range - 10); // from the edge of the player

    // A rock 3 tiles to the right of the player.
    const rows = Array.from({ length: 9 }, (_, y) => (y === 4 ? "ggggPgggrgg" : "ggggggggggg"));
    const world = testWorld(EARTH_RANDOM, mapFromRows(rows));
    world.addPlayer("a", "Alice");
    world.setStyle("a", "ranged");
    const npc = world.spawnNpcAt(DUMMY, tileCenter(10), tileCenter(4));
    world.aim("a", { x: tileCenter(10), y: tileCenter(4) });
    world.tick(TICK_MS);
    const blocked = world.takeProjectileEvents().projectiles[0];
    expect(blocked.reach).toBeLessThan(tileCenter(8) - tileCenter(4));
    ticks(world, 1000);
    expect(health(world, npc)).toBe(10_000);
  });

  describe("projectiles fly over every terrain that does not stop them", () => {
    // Ground with the player on it, dark grass from 4 tiles to the right of the player.
    const twoFloors = () => {
      const rows = Array.from({ length: 9 }, (_, y) => (y === 4 ? "ggggPgggddddddd" : "ggggggggddddddd"));
      const world = testWorld(EARTH_RANDOM, mapFromRows(rows));
      world.addPlayer("a", "Alice");
      return world;
    };

    it("a player's projectile hurts an NPC on other terrain", () => {
      const world = twoFloors();
      world.setStyle("a", "ranged");
      const npc = world.spawnNpcAt(DUMMY, tileCenter(12), tileCenter(4));
      world.aim("a", { x: tileCenter(12), y: tileCenter(4) });
      ticks(world, 1000);
      expect(health(world, npc)).toBeLessThan(10_000);
    });

    it("an NPC's projectile hurts a player on other terrain", () => {
      const world = twoFloors();
      walking(world);
      world.spawnNpcAt({ ...GOBLIN, style: "ranged", speed: 0, aggroRange: 200, stats: { ...GOBLIN.stats, maxHealth: 10_000 } }, tileCenter(12), tileCenter(4));
      ticks(world, 2000);
      expect(hp(world)).toBeLessThan(FULL);
    });
  });

  it("players do not hit players: the projectile flies on to the NPC behind", () => {
    const { world, npc } = shooter("ranged");
    world.addPlayer("b", "Bob", { progress: undefined });
    const bob = world.takePlayer("b")!;
    bob.x = CENTER + 60;
    bob.y = CENTER;
    world.putPlayer(bob);
    ticks(world, 1000);
    expect(hp(world, "b")).toBe(FULL);
    expect(health(world, npc)).toBeLessThan(10_000);
  });

  it("an NPC that is shot comes for the shooter, also from outside its aggro range", () => {
    const { world } = shooter("magic", { ...GOBLIN, stats: { ...GOBLIN.stats, maxHealth: 10_000 } }); // a Goblin that walks
    const start = pos(world, "a");
    ticks(world, 1500);
    // The Goblin (aggro range 100) was 150 away and the player stood still: it came because it was shot.
    expect(world.snapshot().find((b) => b.isNpc)!.x).toBeLessThan(start.x + 150 - 20);
  });

  it("shooting stops a recall", () => {
    const { world } = shooter("ranged");
    world.aim("a", null);
    world.tick(TICK_MS); // the click of shooter() is a shot too
    world.startRecall("a");
    world.tick(TICK_MS);
    expect(world.snapshot().find((b) => b.id === "a")!.recall).toBeGreaterThan(0);
    world.aim("a", { x: CENTER + 150, y: CENTER });
    world.tick(TICK_MS);
    expect(world.snapshot().find((b) => b.id === "a")!.recall).toBeUndefined();
  });

});

describe("World: NPCs that shoot", () => {
  const RANGED_GOBLIN: NpcType = { ...GOBLIN, style: "ranged", stats: { ...GOBLIN.stats, maxHealth: 10_000 } };

  it("chase until their shooting distance, stand still there and shoot at the player", () => {
    const world = worldWithEarthPlayer();
    walking(world);
    const npc = world.spawnNpcAt({ ...RANGED_GOBLIN, aggroRange: 400 }, CENTER + 350, CENTER);
    ticks(world, 3000);
    const goblin = world.snapshot().find((b) => b.id === npc)!;
    expect(goblin.x - CENTER).toBeCloseTo(PROJECTILES.ranged.npcDistance, 0);
    expect(hp(world)).toBeLessThan(FULL);
  });

  it("do not stand still and shoot past a corner where their projectiles would hit the wall: they come closer first", () => {
    // A block of rock between the NPC (top right) and the player (bottom left): the straight line between them crosses it.
    const rows = Array.from({ length: 15 }, (_, y) =>
      Array.from({ length: 30 }, (_, x) => (x === 4 && y === 10 ? "P" : x >= 8 && x <= 10 && y <= 8 ? "r" : "g")).join(""),
    );
    const world = testWorld(EARTH_RANDOM, mapFromRows(rows));
    world.addPlayer("a", "Alice");
    walking(world);
    const start = { x: tileCenter(25), y: tileCenter(3) };
    const npc = world.spawnNpcAt({ ...RANGED_GOBLIN, aggroRange: 400 }, start.x, start.y);
    world.tick(TICK_MS);
    world.takeProjectileEvents();
    ticks(world, 500);
    // Within its shooting distance, but no clear shot: it walks on and does not shoot into the rock.
    expect(Math.hypot(start.x - tileCenter(4), start.y - tileCenter(10))).toBeLessThan(PROJECTILES.ranged.npcDistance);
    const goblin = world.snapshot().find((b) => b.id === npc)!;
    expect(Math.hypot(goblin.x - start.x, goblin.y - start.y)).toBeGreaterThan(10);
    expect(world.takeProjectileEvents().projectiles.filter((p) => p.element === GOBLIN.element)).toHaveLength(0);
    ticks(world, 4000);
    expect(hp(world)).toBeLessThan(FULL);
  });

  it("hit with their whole hit, one projectile per hit, when they hit every few seconds", () => {
    const world = worldWithEarthPlayer();
    walking(world);
    world.spawnNpcAt({ ...RANGED_GOBLIN, hitIntervalMs: 3000, stats: { ...RANGED_GOBLIN.stats, attack: 30, regenPercent: 0 } }, CENTER + 100, CENTER);
    ticks(world, 1000);
    // ranged against melee: no bonus; the player regenerates nothing while being hit.
    expect(hp(world)).toBeCloseTo(FULL - 30);
    expect(world.takeProjectileEvents().projectiles).toHaveLength(1);
  });

  it("that hit everybody who fights them (the Dragon) shoot one projectile per hit at each of them", () => {
    const world = worldWithEarthPlayer();
    world.addPlayer("b", "Bob");
    const b = world.takePlayer("b")!;
    b.y = CENTER + 60;
    world.putPlayer(b);
    const dragon: NpcType = { ...RANGED_GOBLIN, element: "fire", speed: 0, hitIntervalMs: 2000, fullAttackOnEach: true };
    world.spawnNpcAt(dragon, CENTER + 150, CENTER);
    for (const id of ["a", "b"]) {
      world.setStyle(id, "ranged");
      world.aim(id, { x: CENTER + 150, y: CENTER });
    }
    ticks(world, 1000);
    world.takeProjectileEvents();
    ticks(world, 2000);
    expect(world.takeProjectileEvents().projectiles.filter((p) => p.element === "fire")).toHaveLength(2);
  });

  describe("the Dragon", () => {
    // Hot floor, with a pool of lava between the player (left) and the Dragon (right).
    const nest = () => {
      const rows = Array.from({ length: 9 }, (_, y) => (y === 4 ? "hhhhPhhLLLL" + "h".repeat(60) : "hhhhhhhLLLL" + "h".repeat(60)));
      const world = testWorld(EARTH_RANDOM, mapFromRows(rows));
      world.addPlayer("a", "Alice");
      walking(world);
      return world;
    };
    const DRAGON = NPC_TYPES.find((t) => t.name === "Dragon")!;
    // Weak, so that the player survives a hit.
    const still: NpcType = { ...DRAGON, speed: 0, aggroRange: 1000, burn: undefined, stats: { ...DRAGON.stats, attack: 1 } };

    it("shoots over the lava pools of its nest", () => {
      const world = nest();
      world.spawnNpcAt(still, tileCenter(16), tileCenter(4));
      ticks(world, 1000);
      expect(hp(world)).toBeLessThan(FULL);
    });

    it("switches between fire and lava every 3 seconds, also when it is not fighting, and its breath with it", () => {
      const world = nest();
      const dragon = world.spawnNpcAt({ ...still, aggroRange: 0 }, tileCenter(16), tileCenter(4));
      const element = () => world.snapshot().find((b) => b.id === dragon)!.element;
      const seen = [element()];
      for (let i = 0; i < 4; i++) {
        ticks(world, 2900);
        seen.push(element());
        ticks(world, 100);
        seen.push(element());
      }
      expect(seen).toEqual(["fire", "fire", "lava", "lava", "fire", "fire", "lava", "lava", "fire"]);

      const fighting = nest();
      fighting.spawnNpcAt(still, tileCenter(16), tileCenter(4));
      ticks(fighting, 2500);
      expect(new Set(fighting.takeProjectileEvents().projectiles.map((p) => p.element))).toEqual(new Set(["fire"]));
      ticks(fighting, 2500);
      expect(new Set(fighting.takeProjectileEvents().projectiles.map((p) => p.element))).toEqual(new Set(["lava"]));
    });

    it("shoots twice as far as other ranged NPCs, and stands twice as far from its target", () => {
      expect(DRAGON.shootingRangeFactor).toBe(2);
      const world = nest();
      // Further than the reach of other ranged NPCs (260), within twice that.
      world.spawnNpcAt(still, tileCenter(4) + 450, tileCenter(4));
      ticks(world, 1000);
      expect(hp(world)).toBeLessThan(FULL);

      const chasing = nest();
      const dragon = chasing.spawnNpcAt({ ...still, speed: DRAGON.speed }, tileCenter(4) + 520, tileCenter(4));
      ticks(chasing, 3000);
      const at = chasing.snapshot().find((b) => b.id === dragon)!;
      expect(at.x - tileCenter(4)).toBeCloseTo(2 * PROJECTILES.ranged.npcDistance, 0);
    });
  });

  it("touched by their target, they keep shooting", () => {
    const world = worldWithEarthPlayer();
    walking(world);
    world.spawnNpcAt({ ...RANGED_GOBLIN, stats: { ...RANGED_GOBLIN.stats, attack: 8 } }, CENTER + 18, CENTER);
    ticks(world, 1000);
    expect(world.takeProjectileEvents().projectiles.length).toBeGreaterThanOrEqual(3);
  });
});
