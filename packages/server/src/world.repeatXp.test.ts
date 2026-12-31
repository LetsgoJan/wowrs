import { describe, expect, it } from "vitest";
import { BALL_RADIUS, REPEAT_XP_MS, TICK_MS, npcRespawnMs, type NpcType } from "@prymoris/shared";
import type { Ball } from "./ball";
import { CHEESE_MS } from "./npcBehaviour";
import { RepeatXp } from "./repeatXp";
import { GOBLIN } from "./testBalls";
import { CENTER, attack, testWorld, worldWithEarthPlayer } from "./testWorld";
import type { World } from "./world";

const TOUCH = BALL_RADIUS + GOBLIN.radius; // player against Goblin
/** A Goblin that does nothing back: no attack, lots of health, no regeneration. */
const DUMMY: NpcType = { ...GOBLIN, stats: { ...GOBLIN.stats, maxHealth: 10_000, attack: 0, regenPercent: 0 } };

const balls = (world: World) => (world as unknown as { balls: Map<string, Ball> }).balls;
const xp = (world: World) => balls(world).get("a")!.elementXp.earth;
const moveTo = (world: World, x: number) => {
  balls(world).get("a")!.x = x;
};
const notices = (world: World) => world.ownState("a")!.events.flatMap((e) => (e.type === "notice" ? [e.text] : []));
const ticks = (world: World, ms: number) => {
  for (let t = 0; t < ms; t += TICK_MS) world.tick(TICK_MS);
};
/** XP the player gains in `ms`. */
const gained = (world: World, ms: number) => {
  const before = xp(world);
  ticks(world, ms);
  return xp(world) - before;
};

/** An earth player "a" in the center, with a repeat XP clock the test controls. */
function setup(world = worldWithEarthPlayer()) {
  attack(world, CENTER + TOUCH);
  const clock = { ms: 0 };
  world.repeatXp = new RepeatXp(() => clock.ms);
  return { world, clock };
}

describe("World: repeat XP", () => {
  it("a player gets 10% less XP from the next NPC of a spawn it killed in the last 2 minutes, and is told why", () => {
    const { world, clock } = setup();
    world.spawnNpcAt(GOBLIN, CENTER + TOUCH, CENTER);
    expect(gained(world, 10_000)).toBeCloseTo(GOBLIN.stats.maxHealth); // dead: all its health is XP
    // Away while it respawns , then back to it.
    moveTo(world, CENTER - 1000);
    ticks(world, npcRespawnMs(GOBLIN));
    moveTo(world, CENTER);
    expect(notices(world)).toEqual([]);
    expect(gained(world, 10_000)).toBeCloseTo(GOBLIN.stats.maxHealth * 0.9);
    expect(notices(world)).toEqual(["You killed this Goblin recently: you get only 90% of the XP and the chance of loot from it for 2 more minutes."]);
    // That kill started the 2 minutes over; after them, full XP again.
    clock.ms += REPEAT_XP_MS;
    moveTo(world, CENTER - 1000);
    ticks(world, npcRespawnMs(GOBLIN));
    moveTo(world, CENTER);
    expect(gained(world, 10_000)).toBeCloseTo(GOBLIN.stats.maxHealth);
    expect(notices(world)).toEqual([]);
  });

  it("the NPC of a spawn the player killed 10 times gives no XP any more, and the player is told", () => {
    const { world } = setup();
    const id = world.spawnNpcAt(GOBLIN, CENTER + TOUCH, CENTER);
    const spawn = (world as unknown as { npcs: { spawnKey(id: string): string } }).npcs.spawnKey(id);
    for (let i = 0; i < 10; i++) world.repeatXp.mark(balls(world).get("a")!.name, spawn, "killed");
    expect(gained(world, 10_000)).toBe(0);
    expect(balls(world).get("a")!.counts!["kill:Goblin"]).toBe(1);
    expect(notices(world)).toEqual(["You killed this Goblin recently: you get no XP and no loot from it for 2 more minutes."]);
  });

  it("the NPC of a spawn the player killed 10 times leaves it no loot any more", () => {
    const loot = (kills: number) => {
      const fresh = testWorld(() => 0); // always a drop
      fresh.addPlayer("a", "Alice");
      const { world } = setup(fresh);
      const id = world.spawnNpcAt(GOBLIN, CENTER + TOUCH, CENTER);
      const spawn = (world as unknown as { npcs: { spawnKey(id: string): string } }).npcs.spawnKey(id);
      for (let i = 0; i < kills; i++) world.repeatXp.mark(balls(world).get("a")!.name, spawn, "killed");
      ticks(world, 10_000);
      const { inventory, bones, counts } = balls(world).get("a")!;
      expect(counts!["kill:Goblin"]).toBe(1);
      return [(inventory ?? []).filter(Boolean).length, Object.keys(bones ?? {}).length];
    };
    expect(loot(0)).toEqual([1, 1]);
    expect(loot(10)).toEqual([0, 0]);
  });

  it("an NPC that is home again after a fight forgets who fought it: only who kills it later gets the kill", () => {
    const { world } = setup();
    world.addPlayer("b", "Bob");
    const bob = balls(world).get("b")!;
    bob.x = CENTER - 1000;
    const id = world.spawnNpcAt({ ...GOBLIN, stats: { ...GOBLIN.stats, attack: 1, maxHealth: 100 } }, CENTER + TOUCH, CENTER);
    ticks(world, 1000);
    expect(balls(world).get(id)!.foughtBy).toEqual(new Set(["a"]));
    world.aim("a", null);
    moveTo(world, CENTER - 1000);
    ticks(world, 8000);
    expect(balls(world).get(id)!.brain!.mode).toBe("home");
    expect(balls(world).get(id)!.foughtBy).toBeUndefined();
    bob.x = CENTER;
    world.aim("b", { x: CENTER + TOUCH, y: CENTER });
    ticks(world, 60_000);
    expect(balls(world).get("b")!.counts!["kill:Goblin"]).toBeGreaterThan(0);
    expect(balls(world).get("a")!.counts?.["kill:Goblin"]).toBeUndefined();
  });

  it("after it evades (a reset), the player that fought it gets 10% less XP from it", () => {
    const { world } = setup();
    world.spawnNpcAt({ ...DUMMY, speed: 0 }, CENTER + TOUCH, CENTER);
    const full = gained(world, 1000);
    expect(full).toBeGreaterThan(0);
    // It deals no damage and does not move: it evades, and is home (and whole) right away.
    ticks(world, CHEESE_MS);
    expect(gained(world, 1000)).toBeCloseTo(full * 0.9);
    expect(notices(world)).toEqual(["This Goblin reset after a fight with you recently: you get only 90% of the XP and the chance of loot from it for 2 more minutes."]);
  });

  it("after it ran home without dying (leash), the player that fought it gets 10% less XP from it; another player full XP", () => {
    const { world } = setup();
    world.addPlayer("b", "Bob");
    balls(world).get("b")!.x = CENTER - 1000;
    // It deals damage, so it does not evade.
    world.spawnNpcAt({ ...DUMMY, stats: { ...DUMMY.stats, attack: 1 } }, CENTER + TOUCH, CENTER);
    const full = gained(world, 1000);
    // The player goes far beyond its leash range: it goes home (where it already is).
    moveTo(world, CENTER - 1000);
    ticks(world, 200);
    moveTo(world, CENTER);
    expect(gained(world, 1000)).toBeCloseTo(full * 0.9);
    expect(notices(world)).toHaveLength(1);
    // Bob never fought it: he gets full XP from it.
    moveTo(world, CENTER - 1000);
    const b = balls(world).get("b")!;
    b.x = CENTER;
    world.aim("b", { x: CENTER + TOUCH, y: CENTER });
    const before = b.elementXp[b.element];
    ticks(world, 1000);
    expect(b.elementXp[b.element] - before).toBeGreaterThan(0);
    expect(world.ownState("b")!.events.filter((e) => e.type === "notice")).toEqual([]);
  });

  it.each(["Dragon", "Baby Goblin", "Baby Snow Fox"])("a boss or a baby NPC (%s) always gives full XP", (name) => {
    const { world } = setup();
    world.spawnNpcAt({ ...DUMMY, name, speed: 0 }, CENTER + TOUCH, CENTER);
    const full = gained(world, 1000);
    ticks(world, CHEESE_MS); // it evades: a reset
    expect(gained(world, 1000)).toBeCloseTo(full);
    expect(notices(world)).toEqual([]);
  });

  it("the Baby Giant is not one of the babies: 10% less XP after a reset", () => {
    const { world } = setup();
    world.spawnNpcAt({ ...DUMMY, name: "Baby Giant", speed: 0 }, CENTER + TOUCH, CENTER);
    const full = gained(world, 1000);
    ticks(world, CHEESE_MS);
    expect(gained(world, 1000)).toBeCloseTo(full * 0.9);
  });

  it("an NPC that does not respawn (of a quest) always gives full XP", () => {
    const { world } = setup();
    const id = world.spawnNpcAt({ ...DUMMY, speed: 0 }, CENTER + TOUCH, CENTER);
    (world as unknown as { npcs: { spawns: Map<string, unknown> } }).npcs.spawns.delete(id);
    const full = gained(world, 1000);
    ticks(world, CHEESE_MS); // it evades
    expect(gained(world, 1000)).toBeCloseTo(full);
    expect(notices(world)).toEqual([]);
  });
});
