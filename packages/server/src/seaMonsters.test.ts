import { describe, it, expect } from "vitest";
import { allStyles } from "@prymoris/shared";
import { MAPS, NPC_TYPES, emptyInventory, perElement, tileCenter, xpForLevel } from "@prymoris/shared";
import { CRAWLER_TYPE } from "./villageAttack";
import { melee } from "./testBalls";
import { World } from "./world";

describe("the sea monsters", () => {
  it("do not live anywhere: only the quest calls them", () => {
    for (const type of NPC_TYPES) expect([type.name, type.race]).toEqual([type.name, undefined]);
  });

  it("chase a player over every terrain, also off that of their spawn tile", () => {
    const world = new World(() => 0.5, MAPS.town, "town");
    // From the grass of the village onto the beach (in melee, so that it has to come all the way).
    const id = world.spawnNpcAt({ ...melee(CRAWLER_TYPE), spawnMarker: "crabSpawn" }, tileCenter(1846), tileCenter(970));
    world.addPlayer("a", "Alice", {
      progress: { styleXp: allStyles(perElement(xpForLevel(60))), unlockedSpells: [], element: "water", mapId: "town", position: { x: tileCenter(1854), y: tileCenter(970) }, health: null, coins: 0, inventory: emptyInventory(), teleportUnlocked: false, scrollBought: false },
    });
    for (let t = 0; t < 1000; t += 50) world.tick(50);
    const [npc, me] = [id, "a"].map((i) => world.snapshot().find((b) => b.id === i)!);
    expect(me.health).toBeLessThan(me.maxHealth); // it got there
    expect(npc.x).toBeGreaterThan(tileCenter(1848));
  });
});
