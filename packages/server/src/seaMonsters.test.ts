import { describe, it, expect } from "vitest";
import { ELEMENTS, MAPS, NPC_TYPES, TICK_MS, VILLAGE_MONSTERS, emptyInventory, perElement, tileCenter, xpForLevel, type Element } from "@wowrs/shared";
import { SAILOR_TYPE, WARDEN_TYPE } from "./tideWarden";
import { CENTER, TEST_MAP } from "./testWorld";
import { World } from "./world";

const npcType = (name: string) => NPC_TYPES.find((t) => t.name === name)!;

/** A player with this level in every element, standing still against these NPCs: whether it won, and the part of its health it lost. */
function fight(names: string[], level: number, element: Element) {
  const world = new World(() => 0.5, TEST_MAP);
  world.addPlayer("a", "Alice", {
    progress: {
      elementXp: perElement(xpForLevel(level)),
      unlockedSpells: [...ELEMENTS],
      element,
      mapId: "frelyord",
      position: { x: CENTER, y: CENTER },
      health: null,
      coins: 0,
      inventory: emptyInventory(),
      teleportUnlocked: true,
      scrollBought: false,
    },
  });
  const npcs = names.map((name, i) => world.spawnNpcAt(npcType(name), CENTER + (i % 2 ? -25 : 25), CENTER));
  for (let ms = 0; ms < 300_000 && world.hasBall("a") && npcs.some((id) => world.hasBall(id)); ms += TICK_MS) world.tick(TICK_MS);
  const me = world.snapshot().find((b) => b.id === "a");
  return { won: me !== undefined, lost: me ? 1 - me.health / me.maxHealth : 1 };
}

describe("the sea monsters", () => {
  it("are a race: the Tide Warden, his Drowned Sailors and those in the fishing village", () => {
    for (const type of [WARDEN_TYPE, SAILOR_TYPE, ...VILLAGE_MONSTERS.map(npcType)]) expect([type.name, type.race, type.element]).toEqual([type.name, "seaMonster", "water"]);
    for (const type of NPC_TYPES) expect([type.name, type.race]).toEqual([type.name, VILLAGE_MONSTERS.includes(type.name) ? "seaMonster" : undefined]);
  });

  it("chase a player over every terrain, also off that of their spawn tile", () => {
    const world = new World(() => 0.5, MAPS.town, "town");
    // From the grass of the village onto the beach.
    const id = world.spawnNpcAt(npcType("Deep Crawler"), tileCenter(866), tileCenter(970));
    world.addPlayer("a", "Alice", {
      progress: { elementXp: perElement(xpForLevel(60)), unlockedSpells: [], element: "water", mapId: "town", position: { x: tileCenter(874), y: tileCenter(970) }, health: null, coins: 0, inventory: emptyInventory(), teleportUnlocked: false, scrollBought: false },
    });
    for (let t = 0; t < 2000; t += 50) world.tick(50);
    expect(world.snapshot().find((b) => b.id === id)!.inCombat).toBe(true);
  });

  it("are for players with an average level of 20 to 25: one at a time without bonus, a Brute or two Crawlers with fire", () => {
    const crawler = fight(["Deep Crawler"], 20, "water");
    expect([crawler.won, crawler.lost > 0.15, crawler.lost < 0.7]).toEqual([true, true, true]);
    expect(fight(["Tide Brute"], 22, "fire")).toMatchObject({ won: true });
    expect(fight(["Deep Crawler", "Deep Crawler"], 22, "fire")).toMatchObject({ won: true });
    expect(fight(["Deep Crawler"], 5, "water").won).toBe(false);
    expect(fight(["Tide Brute", "Deep Crawler", "Deep Crawler"], 22, "water").won).toBe(false);
  });
});
