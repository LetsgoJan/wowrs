import { describe, expect, it } from "vitest";
import { EXPLORE_CELL, FRELYORD_MAP, TILE_SIZE, exploredFromText, isExplored } from "@prymoris/shared";
import { World } from "./world";
import { fixedRandom, testWorld } from "./testWorld";

/** A random that is the same every run (with a constant one, the spawns of Frelyord never end). */
function seeded() {
  let state = 12345;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

/** The cell (column, row) a player is in. */
const cellOf = (world: World, id = "a") => {
  const p = world.snapshot().find((b) => b.id === id)!;
  return [Math.floor(p.x / TILE_SIZE / EXPLORE_CELL), Math.floor(p.y / TILE_SIZE / EXPLORE_CELL)] as const;
};
const explored = (world: World, id = "a") => exploredFromText(world.exploredOf(id), FRELYORD_MAP.width, FRELYORD_MAP.height);

describe("World: exploring Frelyord", () => {
  it("a player in Frelyord explores what is around it", () => {
    const world = new World(seeded());
    world.addPlayer("a", "Alice");
    const [column, row] = cellOf(world);
    expect(isExplored(explored(world), column, row)).toBe(false);
    world.tick(50);
    expect(isExplored(explored(world), column, row)).toBe(true);
    expect(isExplored(explored(world), column + 20, row)).toBe(false);
  });

  it("is saved with the character and comes back", () => {
    const world = new World(seeded());
    world.addPlayer("a", "Alice");
    world.tick(50);
    const progress = world.progress("a")!;
    expect(progress.explored).toBe(world.exploredOf("a"));
    const again = new World(seeded());
    again.addPlayer("a", "Alice", { progress });
    const [column, row] = cellOf(again);
    expect(isExplored(explored(again), column, row)).toBe(true);
  });

  it("is not explored on other maps, and a new character has explored nothing", () => {
    const world = testWorld(fixedRandom(0));
    world.addPlayer("a", "Alice");
    world.tick(50);
    expect(world.progress("a")!.explored).toBeUndefined();
    expect(world.exploredOf("a")).toMatch(/^0+$/);
  });

  it("other players do not see it", () => {
    const world = new World(seeded());
    world.addPlayer("a", "Alice");
    world.tick(50);
    expect(world.snapshot().find((b) => b.id === "a")).not.toHaveProperty("explored");
  });
});
