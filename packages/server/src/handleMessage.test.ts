import { describe, it, expect } from "vitest";
import { DEBUG_FAST_FACTOR, DEFAULT_PLAYER_STATS, NO_INPUT } from "@wowrs/shared";
import { World } from "./world";
import { handleMessage } from "./handleMessage";
import { openMap } from "./testBalls";

const DEV = { debug: true };
const PROD = { debug: false };

describe("handleMessage", () => {
  it("ignores input and element changes from a connection that has not joined", () => {
    const world = new World();
    expect(
      handleMessage(world, "a", { type: "input", seq: 1, up: true, down: false, left: false, right: false }, DEV),
    ).toBeNull();
    expect(handleMessage(world, "a", { type: "setElement", element: "ice" }, DEV)).toBeNull();
    expect(world.snapshot()).toEqual([]);
  });

  it("handles input and element changes", () => {
    const world = new World();
    world.addPlayer("a", "Alice");
    const before = world.snapshot()[0];
    world.unlockSpell("a", "water");
    handleMessage(world, "a", { type: "setElement", element: "water" }, DEV);
    handleMessage(world, "a", { type: "input", seq: 1, up: false, down: false, left: false, right: true }, DEV);
    world.tick(50);
    const after = world.snapshot()[0];
    expect(after.element).toBe("water");
    expect(after.x).not.toBe(before.x);
  });

  it("deals 20 damage to yourself with debugDamage in development", () => {
    const world = new World();
    world.addPlayer("a", "Alice");
    handleMessage(world, "a", { type: "debugDamage" }, DEV);
    expect(world.snapshot()[0].health).toBe(DEFAULT_PLAYER_STATS.maxHealth - 20);
  });

  it("ignores debugDamage in production", () => {
    const world = new World();
    world.addPlayer("a", "Alice");
    handleMessage(world, "a", { type: "debugDamage" }, PROD);
    expect(world.snapshot()[0].health).toBe(DEFAULT_PLAYER_STATS.maxHealth);
  });

  it("heals to max health with debugHeal in development only", () => {
    for (const [options, expected] of [[DEV, DEFAULT_PLAYER_STATS.maxHealth], [PROD, DEFAULT_PLAYER_STATS.maxHealth - 20]] as const) {
      const world = new World();
      world.addPlayer("a", "Alice");
      world.damage("a", 20);
      handleMessage(world, "a", { type: "debugHeal" }, options);
      expect(world.snapshot()[0].health).toBe(expected);
    }
  });

  it("switches walking 5 times faster on and off with debugFast in development only", () => {
    /** How far player "a" walks to the right in one second. */
    const walk = (world: World) => {
      const x = world.snapshot()[0].x;
      world.setInput("a", { ...NO_INPUT, right: true });
      world.tick(1000);
      world.setInput("a", NO_INPUT);
      return world.snapshot()[0].x - x;
    };
    const world = new World(Math.random, openMap(400));
    world.addPlayer("a", "Alice");
    const normal = walk(world);
    handleMessage(world, "a", { type: "debugFast" }, DEV);
    expect(walk(world)).toBeCloseTo(normal * DEBUG_FAST_FACTOR);
    handleMessage(world, "a", { type: "debugFast" }, DEV);
    expect(walk(world)).toBeCloseTo(normal);

    const prod = new World(Math.random, openMap(400));
    prod.addPlayer("a", "Alice");
    handleMessage(prod, "a", { type: "debugFast" }, PROD);
    expect(walk(prod)).toBeCloseTo(normal);
  });

  it("changes the level of the active element with debugLevel in development", () => {
    const world = new World();
    world.addPlayer("a", "Alice");
    handleMessage(world, "a", { type: "debugLevel", change: 1 }, DEV);
    handleMessage(world, "a", { type: "debugLevel", change: 1 }, DEV);
    const p = world.snapshot()[0];
    expect(p.elementLevels[p.element]).toBe(3);
    handleMessage(world, "a", { type: "debugLevel", change: -1 }, DEV);
    expect(world.snapshot()[0].elementLevels[p.element]).toBe(2);
  });

  it("ignores debugLevel in production", () => {
    const world = new World();
    world.addPlayer("a", "Alice");
    handleMessage(world, "a", { type: "debugLevel", change: 1 }, PROD);
    expect(world.snapshot()[0].totalLevel).toBe(7);
  });
});
