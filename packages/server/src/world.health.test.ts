import { describe, it, expect } from "vitest";
import {
  BALL_RADIUS,
  DEFAULT_PLAYER_STATS,
  NO_INPUT,
  NPC_TYPES,
  REGEN_DELAY_MS,
  perElement,
  xpForLevel,
} from "@wowrs/shared";
import { holdKeys } from "./testKeys";
import { FULL, REGEN, testWorld, worldWithPlayerInCenter, hp } from "./testWorld";
import { World } from "./world";

describe("World: health", () => {
  it("starts with full health by default: 65 + 5 x total level 7 = 100", () => {
    const world = worldWithPlayerInCenter();
    expect(world.snapshot()[0]).toMatchObject({
      health: DEFAULT_PLAYER_STATS.maxHealth,
      maxHealth: DEFAULT_PLAYER_STATS.maxHealth,
    });
    expect(DEFAULT_PLAYER_STATS.maxHealth).toBe(100);
  });

  it("loses health from damage", () => {
    const world = worldWithPlayerInCenter();
    world.damage("a", 20);
    expect(hp(world)).toBe(FULL - 20);
  });

  it("dies at 0 health and is removed from the world", () => {
    const world = worldWithPlayerInCenter();
    world.damage("a", FULL - 10); // 10 health left
    expect(world.takeDeaths()).toEqual([]);
    world.damage("a", 20);
    expect(world.hasBall("a")).toBe(false);
    expect(world.takeDeaths()).toEqual(["a"]);
    expect(world.takeDeaths()).toEqual([]);
  });

  it("does not go below 0 when damage exceeds health", () => {
    const world = worldWithPlayerInCenter();
    world.damage("a", 1000);
    expect(world.takeDeaths()).toEqual(["a"]);
  });

  it("frees the name after dying", () => {
    const world = worldWithPlayerInCenter();
    world.damage("a", FULL);
    expect(world.addPlayer("b", "Alice").ok).toBe(true);
  });

  it("only regenerates after 3 seconds without damage", () => {
    const world = worldWithPlayerInCenter();
    world.damage("a", 50);
    for (let i = 0; i < REGEN_DELAY_MS / 50; i++) world.tick(50);
    expect(hp(world)).toBe(FULL - 50);
    world.tick(1000);
    expect(hp(world)).toBeCloseTo(FULL - 50 + REGEN); // 5% of max health per second
  });

  it("regenerates gradually, also across the end of the delay", () => {
    const world = worldWithPlayerInCenter();
    world.damage("a", 50);
    world.tick(2900);
    world.tick(200); // 100 ms of this is after the delay
    expect(hp(world)).toBeCloseTo(FULL - 50 + 0.1 * REGEN);
  });

  it("regeneration depends on max health", () => {
    const world = testWorld();
    // Fire level 14 + 6 other elements at level 1 = total level 20, so 65 + 100 = 165 max health.
    world.addPlayer("a", "Alice", { stats: { ...DEFAULT_PLAYER_STATS, elementXp: { ...perElement(0), fire: xpForLevel(14) } } });
    world.damage("a", 100);
    world.tick(REGEN_DELAY_MS);
    world.tick(1000);
    expect(hp(world)).toBeCloseTo(165 - 100 + 0.05 * 165);
  });

  it("regeneration depends on the regen percentage", () => {
    const world = testWorld();
    world.addPlayer("a", "Alice", { stats: { ...DEFAULT_PLAYER_STATS, regenPercent: 10 } });
    world.damage("a", 50);
    world.tick(REGEN_DELAY_MS);
    world.tick(1000);
    expect(hp(world)).toBeCloseTo(FULL - 50 + 0.1 * FULL); // 10% of max health
  });

  it("new damage restarts the delay", () => {
    const world = worldWithPlayerInCenter();
    world.damage("a", 20);
    world.tick(2500);
    world.damage("a", 20);
    world.tick(2500);
    expect(hp(world)).toBe(FULL - 40);
  });

  it("does not regenerate above max health", () => {
    const world = worldWithPlayerInCenter();
    world.damage("a", 10);
    world.tick(REGEN_DELAY_MS + 60_000);
    expect(hp(world)).toBe(DEFAULT_PLAYER_STATS.maxHealth);
  });

  it("ignores damage to an unknown player and negative damage", () => {
    const world = worldWithPlayerInCenter();
    world.damage("x", 20);
    world.damage("a", -20);
    expect(hp(world)).toBe(DEFAULT_PLAYER_STATS.maxHealth);
    expect(world.takeDeaths()).toEqual([]);
  });
});

describe("World: stats", () => {
  it("gives players the default stats, every element at level 1 and total level 7", () => {
    const world = worldWithPlayerInCenter();
    expect(world.snapshot()[0]).toMatchObject({ ...DEFAULT_PLAYER_STATS, health: FULL, totalLevel: 7 });
    expect(world.snapshot()[0].elementLevels).toEqual(perElement(1));
  });

  const npcOfType = (name: string) => {
    const world = testWorld();
    world.spawnNpcAt(NPC_TYPES.find((t) => t.name === name)!, 100, 100);
    return world.snapshot().find((p) => p.isNpc)!;
  };

  it("gives NPCs the radius of their type and players BALL_RADIUS", () => {
    expect(npcOfType("Mosquito").radius).toBe(4);
    expect(npcOfType("Giant").radius).toBe(26);
    const world = testWorld();
    world.addPlayer("a", "Alice");
    expect(world.snapshot()[0].radius).toBe(BALL_RADIUS);
  });

  it("gives Goblins their own stats: earth level 20, total level 26", () => {
    const goblin = npcOfType("Goblin");
    expect(goblin).toMatchObject({ maxHealth: 385, regenPercent: 5, armour: 0, attack: 15, totalLevel: 26 });
    expect(goblin.elementLevels.earth).toBe(20);
  });

  it("gives Frogs water level 25 (total level 31) and Ents nature level 30 (total level 36)", () => {
    const frog = npcOfType("Frog");
    expect(frog).toMatchObject({ element: "water", maxHealth: 270, attack: 50, armour: 0, totalLevel: 31 });
    expect(frog.elementLevels.water).toBe(25);
    const ent = npcOfType("Ent");
    expect(ent).toMatchObject({ element: "nature", maxHealth: 1205, attack: 17, armour: 0, totalLevel: 36 });
    expect(ent.elementLevels.nature).toBe(30);
  });

  it("shares no stats objects between balls or with the snapshot", () => {
    const world = testWorld();
    world.addPlayer("a", "Alice");
    world.addPlayer("b", "Bob");
    const [a] = world.snapshot();
    a.elementXp.fire = 5000;
    expect(world.snapshot()[0].elementXp.fire).toBe(0);
    expect(world.snapshot()[1].elementXp.fire).toBe(0);
    expect(DEFAULT_PLAYER_STATS.elementXp.fire).toBe(0);
  });

  it("does not include internal fields in the snapshot", () => {
    const world = worldWithPlayerInCenter();
    expect(world.snapshot()[0]).not.toHaveProperty("input");
    expect(world.snapshot()[0]).not.toHaveProperty("msSinceDamage");
  });
});

describe("World: no regeneration while walking", () => {
  it("a walking player does not regenerate", () => {
    const world = worldWithPlayerInCenter();
    world.damage("a", 50); // 50 below max
    holdKeys(world, "a", { ...NO_INPUT, right: true });
    for (let i = 0; i < 80; i++) world.tick(50); // 4 s (800 units, not yet at the edge)
    expect(hp(world)).toBe(FULL - 50);
  });

  it("walking does not restart the delay: standing still heals right away", () => {
    const world = worldWithPlayerInCenter();
    world.damage("a", 50);
    holdKeys(world, "a", { ...NO_INPUT, right: true });
    for (let i = 0; i < 80; i++) world.tick(50); // 4 s, past the 3 s delay
    holdKeys(world, "a", NO_INPUT);
    world.tick(1000);
    expect(hp(world)).toBeCloseTo(FULL - 50 + REGEN);
  });

  it("standing still still waits for the rest of the delay", () => {
    const world = worldWithPlayerInCenter();
    world.damage("a", 50);
    holdKeys(world, "a", { ...NO_INPUT, right: true });
    for (let i = 0; i < 40; i++) world.tick(50); // 2 s walking
    holdKeys(world, "a", NO_INPUT);
    world.tick(1000); // 3 s since damage: nothing yet
    expect(hp(world)).toBe(FULL - 50);
    world.tick(1000);
    expect(hp(world)).toBeCloseTo(FULL - 50 + REGEN);
  });

  it("holding a movement key counts as walking, also against a wall or with opposite keys", () => {
    const world = worldWithPlayerInCenter();
    world.damage("a", 50);
    holdKeys(world, "a", { ...NO_INPUT, up: true, left: true });
    for (let i = 0; i < 20 * 20; i++) world.tick(50); // reaches the corner of the world after ~7 s
    expect(hp(world)).toBe(FULL - 50);
    holdKeys(world, "a", { ...NO_INPUT, left: true, right: true });
    world.tick(1000);
    expect(hp(world)).toBe(FULL - 50);
    holdKeys(world, "a", NO_INPUT);
    world.tick(1000);
    expect(hp(world)).toBeCloseTo(FULL - 50 + REGEN);
  });
});
