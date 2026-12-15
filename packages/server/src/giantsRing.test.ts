import { describe, expect, it } from "vitest";
import { NPC_TYPES, STARTER_MAP, emptyInventory, perElement, xpForLevel, type Inventory, type NpcType } from "@wowrs/shared";
import { CENTER, fixedRandom, hp, pos, testWorld } from "./testWorld";
import type { World } from "./world";
import { holdKeys } from "./testKeys";

const type = (name: string) => NPC_TYPES.find((t) => t.name === name)!;
const GIANT = type("Giant");
const RING_INVENTORY: Inventory = ["giantsRing", ...emptyInventory().slice(1)];

/** A world with a player "a" (level 30 in every element) at the center, with this inventory. */
function world(inventory: Inventory = emptyInventory()): World {
  const w = testWorld(fixedRandom(0));
  w.addPlayer("a", "Alice", {
    progress: {
      elementXp: perElement(xpForLevel(30)),
      unlockedSpells: [],
      element: "earth",
      mapId: STARTER_MAP,
      position: { x: CENTER, y: CENTER },
      health: null,
      coins: 0,
      inventory,
      teleportUnlocked: false,
      scrollBought: false,
    },
  });
  return w;
}

function run(w: World, ms: number) {
  for (let t = 0; t < ms; t += 50) w.tick(50);
}

describe("the Giant", () => {
  it("is fast, has an aggro range of 200 and spares players carrying the Giant's Ring", () => {
    expect([GIANT.speed, GIANT.aggroRange, GIANT.leashRange, GIANT.spares]).toEqual([300, 200, 400, "giantsRing"]);
  });

  it("chases a player without the ring and kills them", () => {
    const w = world();
    w.spawnNpcAt(GIANT, CENTER + 180, CENTER);
    run(w, 3000);
    expect(w.hasBall("a") && hp(w) > 0).toBe(false);
  });

  it("does not chase a player with the ring, and touching him starts no fight", () => {
    const w = world(RING_INVENTORY);
    const giant = w.spawnNpcAt(GIANT, CENTER + 150, CENTER);
    run(w, 2000);
    const g = w.snapshot().find((b) => b.id === giant)!;
    expect([g.x, g.y]).toEqual([CENTER + 150, CENTER]);
    // Walk into him.
    holdKeys(w, "a", { up: false, down: false, left: false, right: true });
    run(w, 2000);
    expect(pos(w).x).toBeGreaterThan(CENTER + 100);
    const health = hp(w);
    const giantHealth = w.snapshot().find((b) => b.id === giant)!.health;
    run(w, 2000);
    expect([hp(w), w.snapshot().find((b) => b.id === giant)!.health, w.snapshot().find((b) => b.id === "a")!.inCombat]).toEqual([health, giantHealth, false]);
  });
});

describe("the Giant's Ring", () => {
  /** The players near the center defeat a Baby Giant. */
  function defeatBabyGiant(w: World, babyGiant: NpcType = type("Baby Giant")) {
    const id = w.spawnNpcAt({ ...babyGiant, stats: { ...babyGiant.stats, maxHealth: 1, attack: 0 } }, CENTER + 15, CENTER);
    for (let i = 0; i < 20 && w.hasBall(id); i++) w.tick(50);
    expect(w.hasBall(id)).toBe(false);
  }

  it("comes from the Baby Giant: who fought it gets one, once, and cannot drop it", () => {
    const w = world();
    defeatBabyGiant(w);
    expect(w.possessions("a")!.inventory.filter((i) => i === "giantsRing")).toHaveLength(1);
    expect(w.ownState("a")!.events).toContainEqual({ type: "questNews", text: "You found the Giant's Ring! The Giant in Giant's Reach will know it." });
    defeatBabyGiant(w);
    expect(w.possessions("a")!.inventory.filter((i) => i === "giantsRing")).toHaveLength(1);
    const slot = w.possessions("a")!.inventory.indexOf("giantsRing");
    w.dropItem("a", slot);
    expect(w.possessions("a")!.inventory[slot]).toBe("giantsRing");
  });

  it("is not given with a full inventory, or for another NPC", () => {
    const w = world(emptyInventory().map(() => "fish"));
    defeatBabyGiant(w);
    expect(w.possessions("a")!.inventory).not.toContain("giantsRing");
    expect(w.ownState("a")!.events).toContainEqual({ type: "notice", text: "The Baby Giant dropped a big ring, but your inventory is full." });
    const w2 = world();
    defeatBabyGiant(w2, type("Goblin"));
    expect(w2.possessions("a")!.inventory).not.toContain("giantsRing");
  });
});
