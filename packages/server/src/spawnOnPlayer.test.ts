import { describe, it, expect } from "vitest";
import { NO_INPUT, NPC_RESPAWN_MS } from "@wowrs/shared";
import { holdKeys } from "./testKeys";
import { GOBLIN } from "./testBalls";
import { CENTER, FULL, hp, worldWithEarthPlayer } from "./testWorld";

/** A world where a Goblin is about to respawn on top of the player, who stands still: its id. */
function goblinBackOnPlayer(x = CENTER) {
  const world = worldWithEarthPlayer();
  world.damage(world.spawnNpcAt(GOBLIN, x, CENTER), GOBLIN.stats.maxHealth);
  world.tick(NPC_RESPAWN_MS);
  const goblin = world.snapshot().find((b) => b.isNpc)!.id;
  return { world, goblin };
}

describe("World: an NPC that respawns on top of a player", () => {
  it("does not fight it while it stands still there (no farming while away)", () => {
    const { world, goblin } = goblinBackOnPlayer();
    for (let i = 0; i < 40; i++) world.tick(50);
    expect(hp(world)).toBe(FULL);
    expect(hp(world, goblin)).toBe(GOBLIN.stats.maxHealth);
  });

  it("fights it as usual once the player moves or holds a movement key", () => {
    const { world, goblin } = goblinBackOnPlayer(CENTER + 10);
    holdKeys(world, "a", { ...NO_INPUT, right: true });
    world.tick(50);
    holdKeys(world, "a", NO_INPUT);
    for (let i = 0; i < 20; i++) world.tick(50);
    expect(world.hasBall(goblin) ? hp(world, goblin) : 0).toBeLessThan(GOBLIN.stats.maxHealth);
  });

  it("is not something the clients are told", () => {
    const { world, goblin } = goblinBackOnPlayer();
    expect(world.snapshot().find((b) => b.id === goblin)).not.toHaveProperty("spawnedOn");
  });
});
