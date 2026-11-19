import { describe, it, expect } from "vitest";
import { DEFAULT_PLAYER_STATS } from "@wowrs/shared";
import { World } from "./world";
import { handleMessage } from "./handleMessage";

const DEV = { debug: true };
const PROD = { debug: false };

describe("handleMessage", () => {
  it("lets a player join", () => {
    const world = new World();
    expect(handleMessage(world, "a", { type: "join", name: "Alice" }, DEV)).toEqual({ type: "joined", id: "a" });
    expect(world.hasBall("a")).toBe(true);
  });

  it("reports an error for a duplicate name", () => {
    const world = new World();
    handleMessage(world, "a", { type: "join", name: "Alice" }, DEV);
    expect(handleMessage(world, "b", { type: "join", name: "Alice" }, DEV)).toEqual({
      type: "joinError",
      error: "taken",
    });
    expect(world.hasBall("b")).toBe(false);
  });

  it("ignores a second join from the same connection", () => {
    const world = new World();
    handleMessage(world, "a", { type: "join", name: "Alice" }, DEV);
    expect(handleMessage(world, "a", { type: "join", name: "Bob" }, DEV)).toBeNull();
    expect(world.snapshot().map((p) => p.name)).toEqual(["Alice"]);
  });

  it("ignores input and element changes from a connection that has not joined", () => {
    const world = new World();
    expect(
      handleMessage(world, "a", { type: "input", up: true, down: false, left: false, right: false }, DEV),
    ).toBeNull();
    expect(handleMessage(world, "a", { type: "setElement", element: "ice" }, DEV)).toBeNull();
    expect(world.snapshot()).toEqual([]);
  });

  it("handles input and element changes", () => {
    const world = new World();
    handleMessage(world, "a", { type: "join", name: "Alice" }, DEV);
    const before = world.snapshot()[0];
    handleMessage(world, "a", { type: "setElement", element: "water" }, DEV);
    handleMessage(world, "a", { type: "input", up: false, down: false, left: false, right: true }, DEV);
    world.tick(50);
    const after = world.snapshot()[0];
    expect(after.element).toBe("water");
    expect(after.x).not.toBe(before.x);
  });

  it("deals 20 damage to yourself with debugDamage in development", () => {
    const world = new World();
    handleMessage(world, "a", { type: "join", name: "Alice" }, DEV);
    handleMessage(world, "a", { type: "debugDamage" }, DEV);
    expect(world.snapshot()[0].health).toBe(DEFAULT_PLAYER_STATS.maxHealth - 20);
  });

  it("ignores debugDamage in production", () => {
    const world = new World();
    handleMessage(world, "a", { type: "join", name: "Alice" }, PROD);
    handleMessage(world, "a", { type: "debugDamage" }, PROD);
    expect(world.snapshot()[0].health).toBe(DEFAULT_PLAYER_STATS.maxHealth);
  });

  it("changes the level of the active element with debugLevel in development", () => {
    const world = new World();
    handleMessage(world, "a", { type: "join", name: "Alice" }, DEV);
    handleMessage(world, "a", { type: "debugLevel", change: 1 }, DEV);
    handleMessage(world, "a", { type: "debugLevel", change: 1 }, DEV);
    const p = world.snapshot()[0];
    expect(p.elementLevels[p.element]).toBe(3);
    handleMessage(world, "a", { type: "debugLevel", change: -1 }, DEV);
    expect(world.snapshot()[0].elementLevels[p.element]).toBe(2);
  });

  it("ignores debugLevel in production", () => {
    const world = new World();
    handleMessage(world, "a", { type: "join", name: "Alice" }, PROD);
    handleMessage(world, "a", { type: "debugLevel", change: 1 }, PROD);
    expect(world.snapshot()[0].totalLevel).toBe(7);
  });
});
