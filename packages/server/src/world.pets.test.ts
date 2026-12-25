import { describe, it, expect } from "vitest";
import { COMBAT_STYLES, xpForLevel, type CombatStyle } from "@prymoris/shared";
import { parseProgress, serializeProgress } from "./progress";
import { chooseSpell, fixedRandom, testWorld } from "./testWorld";

/** A world with player "a" (active element water) at level 99 in water in `styles`, level 1 in the rest. */
function worldWithWater99(styles: readonly CombatStyle[] = COMBAT_STYLES) {
  const world = testWorld(fixedRandom(0));
  world.addPlayer("a", "Alice");
  chooseSpell(world, "a", "water");
  world.addPlayer("b", "Bob");
  const progress = world.progress("a")!;
  for (const style of styles) progress.styleXp[style].water = xpForLevel(99);
  world.removePlayer("a");
  world.addPlayer("a", "Alice", { progress });
  return world;
}

const petOf = (world: ReturnType<typeof testWorld>, id = "a") => world.snapshot().find((b) => b.id === id)!.pet;

describe("pets", () => {
  it("a player takes an unlocked pet, everybody sees it, and it can put it away", () => {
    const world = worldWithWater99();
    expect(petOf(world)).toBeUndefined();
    world.choosePet("a", "water");
    expect(petOf(world)).toBe("water");
    world.choosePet("a", null);
    expect(petOf(world)).toBeUndefined();
  });

  it("a pet that is not unlocked cannot be taken", () => {
    const world = worldWithWater99();
    world.choosePet("a", "fire");
    expect(petOf(world)).toBeUndefined();
    world.choosePet("b", "water");
    expect(petOf(world, "b")).toBeUndefined();
  });

  it("needs 99 in all three combat styles: 99 in melee and ranged is not enough", () => {
    const world = worldWithWater99(["melee", "ranged"]);
    world.choosePet("a", "water");
    expect(petOf(world)).toBeUndefined();
  });

  it("is saved with the character and comes back", () => {
    const world = worldWithWater99();
    world.choosePet("a", "water");
    const saved = parseProgress(serializeProgress(world.progress("a")!), "fire");
    expect(saved.pet).toBe("water");
    world.removePlayer("a");
    world.addPlayer("a", "Alice", { progress: saved });
    expect(petOf(world)).toBe("water");
  });

  it("is gone when the level of its element goes below 99 (debug key)", () => {
    const world = worldWithWater99();
    world.choosePet("a", "water");
    world.debug.changeLevel("a", -1);
    expect(petOf(world)).toBeUndefined();
    expect(world.progress("a")!.pet).toBeUndefined();
  });

  it("a saved pet that is not unlocked, or not a pet, does not come back", () => {
    expect(parseProgress(JSON.stringify({ pet: "wood" }), "fire").pet).toBeUndefined();
    const world = testWorld(fixedRandom(0));
    world.addPlayer("a", "Alice", { progress: parseProgress(JSON.stringify({ pet: "water" }), "fire") });
    expect(petOf(world)).toBeUndefined();
  });
});
