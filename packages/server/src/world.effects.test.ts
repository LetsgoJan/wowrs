import { describe, it, expect } from "vitest";
import { TICK_MS } from "@prymoris/shared";
import { testNpcType } from "./testBalls";
import { CENTER, chooseSpell, walking, worldWithPlayerInCenter } from "./testWorld";
import type { World } from "./world";

/** What clients see of the effects of a fight (see NPC specials in docs/DESIGN.md). */
describe("World: effects that everybody sees", () => {
  const see = (world: World, id: string) => world.stateOf(id);
  /** A player next to this NPC, that hits it right away (melee). */
  function hitBy(name: string, changes: Parameters<typeof testNpcType>[3] = {}) {
    const world = worldWithPlayerInCenter();
    chooseSpell(world, "a", "ice");
    const npc = world.spawnNpcAt(testNpcType(name, 1000, 10, { style: "melee", ...changes }), CENTER + 30, CENTER);
    walking(world);
    world.tick(TICK_MS);
    return { world, npc };
  }

  it("burning, until it is over", () => {
    const { world, npc } = hitBy("Lava Gollum", { burn: { damagePerSecond: 1, durationMs: 500 } });
    expect(see(world, "a").burning).toBe(true);
    world.damage(npc, 10_000);
    for (let i = 0; i < 12; i++) world.tick(TICK_MS);
    expect(see(world, "a").burning).toBeUndefined();
  });

  it("poison, with the number of stacks", () => {
    const { world } = hitBy("Swamp Toad");
    expect(see(world, "a").poisoned).toBe(1);
    for (let t = 0; t < 1050; t += TICK_MS) world.tick(TICK_MS);
    expect(see(world, "a").poisoned).toBe(2);
  });

  it("who steals life from whom, for a moment", () => {
    const { world, npc } = hitBy("Leech", { hitIntervalMs: 5000 });
    expect(see(world, npc).drains).toBe("a");
    for (let t = 0; t < 700; t += TICK_MS) world.tick(TICK_MS);
    expect(see(world, npc).drains).toBeUndefined();
  });

  it("the bloodlust of an NPC, only while the player it chases is weak", () => {
    const { world, npc } = hitBy("Shark", { hitIntervalMs: 5000 });
    expect(see(world, npc).enraged).toBeUndefined();
    world.damage("a", 45);
    expect(see(world, npc).enraged).toBe(true);
  });
});
