import { holdKeys } from "./testKeys";
import { describe, it, expect } from "vitest";
import { NO_INPUT, tileCenter } from "@prymoris/shared";
import { addDamage, floorDamage, floorSpeedFactor } from "./hazards";
import { mapFromRows, testGoblin, testPlayer } from "./testBalls";
import { World } from "./world";

// Ground, super hot floor, hot floor.
const map = mapFromRows(["gHhP"]);

describe("floorDamage", () => {
  it("burns 10% of max health per second on super hot floor, by the tile under the center", () => {
    const p = testPlayer("p", tileCenter(1), tileCenter(0));
    expect(floorDamage([p], map, 1000).get("p")).toBeCloseTo(p.maxHealth * 0.1);
    expect(floorDamage([p], map, 50).get("p")).toBeCloseTo(p.maxHealth * 0.1 * 0.05);
    // Center just on the hot floor next to it: no damage.
    const q = testPlayer("q", 2 * 10 + 0.1, tileCenter(0));
    expect(floorDamage([q], map, 1000).has("q")).toBe(false);
  });

  it("does not hurt on other floors, or NPCs", () => {
    const onGround = testPlayer("a", tileCenter(0), tileCenter(0));
    const onHot = testPlayer("b", tileCenter(2), tileCenter(0));
    const npc = testGoblin("n", tileCenter(1), tileCenter(0));
    expect(floorDamage([onGround, onHot, npc], map, 1000).size).toBe(0);
  });
});

describe("addDamage", () => {
  it("sums damage per id", () => {
    const total = addDamage(new Map([["a", 1], ["b", 2]]), new Map([["a", 3], ["c", 4]]));
    expect([...total]).toEqual([["a", 4], ["b", 2], ["c", 4]]);
  });
});

describe("World on super hot floor", () => {
  // The player spawn is surrounded by super hot floor, so it is super hot floor too.
  const hot = mapFromRows(["HHH", "HPH", "HHH"]);

  it("hurts a player standing on it, keeps them from regenerating, and can kill them", () => {
    const world = new World(() => 0, hot);
    world.addPlayer("a", "Alice");
    const max = world.snapshot()[0].health;
    world.tick(1000);
    expect(world.snapshot()[0].health).toBeCloseTo(max * 0.9);
    // Ten seconds on it: the 3 second regeneration delay never passes, so it is fatal.
    for (let i = 0; i < 9; i++) world.tick(1000);
    expect(world.snapshot()).toHaveLength(0);
    expect(world.takeDeaths()).toEqual(["a"]);
  });
});

describe("floorSpeedFactor", () => {
  // Snow, snowy ground, ground.
  const snowMap = mapFromRows(["nogP"]);

  it("slows a player whose center is on snow by 30%", () => {
    expect(floorSpeedFactor(testPlayer("p", tileCenter(0), tileCenter(0)), snowMap)).toBeCloseTo(0.7);
    // Center just on the snowy ground next to it: not slowed.
    expect(floorSpeedFactor(testPlayer("q", 10 + 0.1, tileCenter(0)), snowMap)).toBe(1);
  });

  it("slows a player on bog by 30%, but not on heath, and no NPCs", () => {
    const moor = mapFromRows(["ЯЮgP"]);
    expect(floorSpeedFactor(testPlayer("p", tileCenter(0), tileCenter(0)), moor)).toBeCloseTo(0.7);
    expect(floorSpeedFactor(testPlayer("p", tileCenter(1), tileCenter(0)), moor)).toBe(1);
    expect(floorSpeedFactor(testGoblin("n", tileCenter(0), tileCenter(0)), moor)).toBe(1);
  });

  it("slows a player on a mudflat by 15%, but not in the salt marsh or a grain field, and no NPCs", () => {
    const shore = mapFromRows(["БДЗP"]);
    expect(floorSpeedFactor(testPlayer("p", tileCenter(0), tileCenter(0)), shore)).toBeCloseTo(0.85);
    expect(floorSpeedFactor(testPlayer("p", tileCenter(1), tileCenter(0)), shore)).toBe(1);
    expect(floorSpeedFactor(testPlayer("p", tileCenter(2), tileCenter(0)), shore)).toBe(1);
    expect(floorSpeedFactor(testGoblin("n", tileCenter(0), tileCenter(0)), shore)).toBe(1);
  });

  it("does not slow on other floors, or NPCs", () => {
    expect(floorSpeedFactor(testPlayer("p", tileCenter(1), tileCenter(0)), snowMap)).toBe(1);
    expect(floorSpeedFactor(testPlayer("p", tileCenter(2), tileCenter(0)), snowMap)).toBe(1);
    expect(floorSpeedFactor(testGoblin("n", tileCenter(0), tileCenter(0)), snowMap)).toBe(1);
  });
});

describe("World on snow", () => {
  it("moves a player on snow 30% slower", () => {
    // The player spawn is surrounded by snow, so it is snow too.
    const world = new World(() => 0, mapFromRows(["n".repeat(61), "n".repeat(30) + "P" + "n".repeat(30), "n".repeat(61)]));
    world.addPlayer("a", "Alice");
    const x = world.snapshot()[0].x;
    holdKeys(world, "a", { ...NO_INPUT, right: true });
    world.tick(1000);
    expect(world.snapshot()[0].x).toBeGreaterThan(x);
    expect(world.snapshot()[0].vx).toBeCloseTo(200 * 0.7);
  });
});
