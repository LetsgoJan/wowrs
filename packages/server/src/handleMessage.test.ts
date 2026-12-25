import { holdKeys } from "./testKeys";
import { describe, it, expect } from "vitest";
import { DEBUG_FAST_FACTOR, DEBUG_STRONG_FACTOR, DEFAULT_PLAYER_STATS, ELEMENTS, NO_INPUT } from "@prymoris/shared";
import type { GameMap } from "@prymoris/shared";
import { Game } from "./game";
import { handleMessage } from "./handleMessage";
import { GOBLIN, mapFromRows, openMap } from "./testBalls";

const DEV = { debug: true };
const PROD = { debug: false };

/** A game where both maps are open ground (no NPCs, no Wizards). */
function testGame(map: GameMap = openMap(50)): Game {
  return new Game(Math.random, { frelyord: map, town: map });
}

/** Player "a" as the server sends it. */
function me(game: Game) {
  return game.worldOf("a")!.snapshot().find((b) => b.id === "a")!;
}

describe("handleMessage", () => {
  it("chooses the combat style and shoots at where the mouse is held", () => {
    const game = testGame();
    game.addPlayer("a", "Alice");
    handleMessage(game, "a", { type: "setStyle", style: "magic" }, PROD);
    const { x, y } = me(game);
    handleMessage(game, "a", { type: "shoot", at: { x: x + 100, y } }, PROD);
    game.worldOf("a")!.tick(50);
    expect(me(game).style).toBe("magic");
    expect(game.worldOf("a")!.takeProjectileEvents().projectiles).toHaveLength(1);
    handleMessage(game, "a", { type: "shoot", at: null }, PROD);
    game.worldOf("a")!.tick(2000);
    expect(game.worldOf("a")!.takeProjectileEvents().projectiles).toHaveLength(0);
  });

  it("ignores input and element changes from a connection that has not joined", () => {
    const world = testGame();
    expect(
      handleMessage(world, "a", { type: "steps", seq: 1, keys: [1] }, DEV),
    ).toBeNull();
    expect(handleMessage(world, "a", { type: "setElement", element: "ice" }, DEV)).toBeNull();
    expect(world.hasBall("a")).toBe(false);
  });

  it("handles input and element changes", () => {
    const world = testGame();
    world.addPlayer("a", "Alice");
    const before = me(world);
    world.unlockSpell("a", "water");
    handleMessage(world, "a", { type: "setElement", element: "water" }, DEV);
    handleMessage(world, "a", { type: "steps", seq: 1, keys: [8] }, DEV);
    world.tick(50);
    const after = me(world);
    expect(after.element).toBe("water");
    expect(after.x).not.toBe(before.x);
  });

  it("runs the steps of one message as steps with the numbers after the first", () => {
    const world = testGame();
    world.addPlayer("a", "Alice");
    const before = me(world);
    handleMessage(world, "a", { type: "steps", seq: 4, keys: [8, 8, 8] }, DEV);
    world.tick(50);
    const after = me(world);
    expect(after.inputSeq).toBe(6);
    expect(after.x).toBeGreaterThan(before.x);
    expect(after.y).toBe(before.y);
  });

  it("deals 20 damage to yourself with debugDamage in development", () => {
    const world = testGame();
    world.addPlayer("a", "Alice");
    handleMessage(world, "a", { type: "debugDamage" }, DEV);
    expect(me(world).health).toBe(DEFAULT_PLAYER_STATS.maxHealth - 20);
  });

  it("ignores debugDamage in production", () => {
    const world = testGame();
    world.addPlayer("a", "Alice");
    handleMessage(world, "a", { type: "debugDamage" }, PROD);
    expect(me(world).health).toBe(DEFAULT_PLAYER_STATS.maxHealth);
  });

  it("gives 10,000 coins with debugCoins in development only", () => {
    const world = testGame();
    world.addPlayer("a", "Alice");
    handleMessage(world, "a", { type: "debugCoins" }, PROD);
    expect(world.possessions("a")!.coins).toBe(0);
    handleMessage(world, "a", { type: "debugCoins" }, DEV);
    handleMessage(world, "a", { type: "debugCoins" }, DEV);
    expect(world.possessions("a")!.coins).toBe(20_000);
  });

  it("unlocks every elemental spell for good with debugSpells in development only", () => {
    const world = testGame();
    world.addPlayer("a", "Alice");
    handleMessage(world, "a", { type: "debugSpells" }, PROD);
    expect(me(world).availableSpells).toEqual([]);
    handleMessage(world, "a", { type: "debugSpells" }, DEV);
    expect(me(world).availableSpells).toEqual([...ELEMENTS]);
    expect(world.worldOf("a")!.progress("a")!.unlockedSpells).toHaveLength(ELEMENTS.length); // saved
  });

  it("takes an unlocked pet with choosePet, and puts it away with null", () => {
    const world = testGame();
    world.addPlayer("a", "Alice");
    // 99 in all three combat styles (the debug key raises the active style).
    for (const style of ["melee", "ranged", "magic"] as const) {
      handleMessage(world, "a", { type: "setStyle", style }, PROD);
      for (let i = 0; i < 98; i++) handleMessage(world, "a", { type: "debugLevel", change: 1 }, DEV);
    }
    handleMessage(world, "a", { type: "choosePet", pet: me(world).element }, PROD);
    expect(me(world).pet).toBe(me(world).element);
    handleMessage(world, "a", { type: "choosePet", pet: null }, PROD);
    expect(me(world).pet).toBeUndefined();
  });

  it("heals to max health with debugHeal in development only", () => {
    for (const [options, expected] of [[DEV, DEFAULT_PLAYER_STATS.maxHealth], [PROD, DEFAULT_PLAYER_STATS.maxHealth - 20]] as const) {
      const world = testGame();
      world.addPlayer("a", "Alice");
      world.damage("a", 20);
      handleMessage(world, "a", { type: "debugHeal" }, options);
      expect(me(world).health).toBe(expected);
    }
  });

  it("switches walking 5 times faster on and off with debugFast in development only", () => {
    /** How fast player "a" walks to the right after a second, then stops again. */
    const walk = (world: Game) => {
      holdKeys(world, "a", { ...NO_INPUT, right: true });
      world.tick(1000);
      const speed = me(world).vx;
      holdKeys(world, "a", NO_INPUT);
      world.tick(1000);
      return speed;
    };
    const world = testGame(openMap(400));
    world.addPlayer("a", "Alice");
    const normal = walk(world);
    handleMessage(world, "a", { type: "debugFast" }, DEV);
    expect(walk(world)).toBeCloseTo(normal * DEBUG_FAST_FACTOR);
    handleMessage(world, "a", { type: "debugFast" }, DEV);
    expect(walk(world)).toBeCloseTo(normal);

    const prod = testGame(openMap(400));
    prod.addPlayer("a", "Alice");
    handleMessage(prod, "a", { type: "debugFast" }, PROD);
    expect(walk(prod)).toBeCloseTo(normal);
  });

  it("switches dealing 10 times more damage on and off with debugStrong in development only", () => {
    /** The damage of one swing, or of one arrow, on a Goblin. */
    const deal = (style: "melee" | "ranged", options: { debug: boolean }, times: number) => {
      const game = new Game(() => 0, { frelyord: openMap(50), town: openMap(50) }); // always the same element
      game.addPlayer("a", "Alice");
      handleMessage(game, "a", { type: "setStyle", style }, PROD);
      for (let i = 0; i < times; i++) handleMessage(game, "a", { type: "debugStrong" }, options);
      const world = game.worldOf("a")!;
      const { x, y, radius } = me(game);
      const id = world.spawnNpcAt({ ...GOBLIN, stats: { ...GOBLIN.stats, maxHealth: 1000 } }, x + radius + GOBLIN.radius + (style === "melee" ? 0 : 30), y);
      const health = () => world.snapshot().find((b) => b.id === id)!.health;
      const before = health();
      handleMessage(game, "a", { type: "shoot", at: { x: x + 100, y } }, PROD);
      for (let i = 0; i < 40 && health() === before; i++) world.tick(50);
      return before - health();
    };
    for (const style of ["melee", "ranged"] as const) {
      const normal = deal(style, DEV, 0);
      expect(normal).toBeGreaterThan(0);
      expect(deal(style, DEV, 1)).toBeCloseTo(normal * DEBUG_STRONG_FACTOR);
      expect(deal(style, DEV, 2)).toBeCloseTo(normal);
      expect(deal(style, PROD, 1)).toBeCloseTo(normal);
    }
  });

  it("changes the level of the active element with debugLevel in development", () => {
    const world = testGame();
    world.addPlayer("a", "Alice");
    handleMessage(world, "a", { type: "debugLevel", change: 1 }, DEV);
    handleMessage(world, "a", { type: "debugLevel", change: 1 }, DEV);
    const p = me(world);
    expect(p.elementLevels[p.element]).toBe(3);
    handleMessage(world, "a", { type: "debugLevel", change: -1 }, DEV);
    expect(me(world).elementLevels[p.element]).toBe(2);
  });

  it("ignores debugLevel in production", () => {
    const world = testGame();
    world.addPlayer("a", "Alice");
    handleMessage(world, "a", { type: "debugLevel", change: 1 }, PROD);
    expect(me(world).totalLevel).toBe(21);
  });
});

describe("handleMessage: teleport", () => {
  it("teleports a player near a Wizard to the other map", () => {
    const town = mapFromRows(["ggggg", "gxgPg", "ggggg"]);
    const game = new Game(Math.random, { frelyord: openMap(50), town });
    game.addPlayer("a", "Alice");
    const progress = game.progress("a")!;
    game.removePlayer("a");
    game.addPlayer("a", "Alice", { progress: { ...progress, teleportUnlocked: true } });
    expect(handleMessage(game, "a", { type: "teleport" }, PROD)).toBeNull();
    expect(game.mapOf("a")).toBe("frelyord");
  });
});
