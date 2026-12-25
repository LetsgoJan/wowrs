import { describe, it, expect } from "vitest";
import { allStyles } from "@prymoris/shared";
import { NPC_TYPES, MOUNTAIN_NPCS, npcStyle, TICK_MS, elementDamageMultiplier, ELEMENTS, emptyInventory, perElement, xpForLevel, type Element, type NpcType } from "@prymoris/shared";
import { CENTER, TEST_MAP } from "./testWorld";
import { World } from "./world";

/**
 * The balance of Stonecrown, by playing out whole fights: players with this level in every
 * element, standing still against one NPC until one side is gone. They fight in the combat style of the NPC, so that
 * neither side has the bonus of the combat styles (a ranged player shoots from where it stands).
 */
const npcType = (name: string): NpcType => NPC_TYPES.find((t) => t.name === name)!;

/** The element with the +50% bonus against this NPC. */
const bestAgainst = ({ element }: { element: Element }): Element => ELEMENTS.find((e) => elementDamageMultiplier(e, element) === 1.5)!;

/** Fights `name` (with "best": always the element with the +50% bonus, also when the NPC switches) and returns who won, how long it took and the part of its health the player lost. */
function fight(name: string, level: number, element: Element | "best", players = 1) {
  const type = npcType(name);
  const world = new World(Math.random, TEST_MAP);
  const near = type.radius + 10;
  const ids = Array.from({ length: players }, (_, i) => `p${i}`);
  ids.forEach((id, i) => {
    const angle = (i / players) * Math.PI * 2;
    world.addPlayer(id, `Player ${i}`, {
      progress: {
        styleXp: allStyles(perElement(xpForLevel(level))),
        style: npcStyle(type),
        unlockedSpells: [...ELEMENTS],
        element: element === "best" ? bestAgainst(type) : element,
        mapId: "frelyord",
        position: { x: CENTER + Math.cos(angle) * near, y: CENTER + Math.sin(angle) * near },
        health: null,
        coins: 0,
        inventory: emptyInventory(),
        teleportUnlocked: true,
        scrollBought: false,
      },
    });
  });
  const npc = world.spawnNpcAt(type, CENTER, CENTER);
  for (const id of ids) world.aim(id, { x: CENTER, y: CENTER });
  let lost = 0;
  let ms = 0;
  while (world.hasBall(npc) && ids.some((id) => world.hasBall(id)) && ms < 300_000) {
    if (element === "best") {
      const now = bestAgainst(world.snapshot().find((b) => b.id === npc)!);
      for (const id of ids) world.setElement(id, now);
    }
    world.tick(TICK_MS);
    ms += TICK_MS;
    for (const b of world.snapshot()) if (b.id === "p0") lost = 1 - b.health / b.maxHealth;
  }
  const alive = ids.filter((id) => world.hasBall(id)).length;
  return { won: !world.hasBall(npc), alive, seconds: ms / 1000, lost: alive ? lost : 1 };
}

describe("the NPCs of Stonecrown and Frostpeak", () => {
  it("near the pass can be beaten one at a time from an average level of 40, with any element that has no disadvantage", () => {
    for (const name of ["Mountain Goat", "Harpy", "Snow Leopard"]) {
      const r = fight(name, 40, npcType(name).element);
      expect([name, r.won, r.lost < 0.8]).toEqual([name, true, true]);
      expect(r.lost).toBeGreaterThan(0.2); // and they are not harmless
    }
  });

  it("deeper in need the right element at an average level of 47, and are dangerous without it", () => {
    for (const name of ["Storm Spirit", "Mountain Troll", "Stone Golem"]) {
      const type = npcType(name);
      const right = fight(name, 47, bestAgainst(type));
      expect([name, right.won, right.lost < 0.85]).toEqual([name, true, true]);
      expect(fight(name, 47, type.element).lost).toBeGreaterThan(0.6);
    }
  });

  it("are still a fight at an average level of 55", () => {
    for (const name of MOUNTAIN_NPCS) expect([name, fight(name, 55, npcType(name).element).lost > 0.15]).toEqual([name, true]);
  });

  it("are too strong for players that just start in Frelyord", () => {
    for (const name of MOUNTAIN_NPCS.filter((n) => n !== "Mountain Goat")) expect([name, fight(name, 25, npcType(name).element).won]).toEqual([name, false]);
  });

  it("the Dragon is for a group: one player loses, five that switch to the right element win", () => {
    expect(fight("Dragon", 55, "best").won).toBe(false);
    expect(fight("Dragon", 50, "best", 2).won).toBe(false);
    expect(fight("Dragon", 52, "best", 4).won).toBe(false);
    const group = fight("Dragon", 55, "best", 5);
    expect([group.won, group.alive]).toEqual([true, 5]);
  });
});
