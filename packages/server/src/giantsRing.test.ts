import { describe, expect, it } from "vitest";
import { allStyles } from "@wowrs/shared";
import { FRELYORD_MAP, NPC_TYPES, STARTER_MAP, emptyInventory, perElement, tileCenter, xpForLevel, type Equipment, type Inventory, type NpcType } from "@wowrs/shared";
import { CENTER, fixedRandom, hp, pos, testWorld, walking } from "./testWorld";
import { World } from "./world";
import { holdKeys } from "./testKeys";

const type = (name: string) => NPC_TYPES.find((t) => t.name === name)!;
const GIANT = type("Giant");
const WORN: Equipment = { ring: "giantsRing" };

/** A world with a player "a" (level 30 in every element) at the center, with this inventory, wearing this. */
function world(inventory: Inventory = emptyInventory(), equipment: Equipment = {}): World {
  const w = testWorld(fixedRandom(0));
  w.addPlayer("a", "Alice", {
    progress: {
      styleXp: allStyles(perElement(xpForLevel(30))),
      unlockedSpells: [],
      element: "earth",
      mapId: STARTER_MAP,
      position: { x: CENTER, y: CENTER },
      health: null,
      coins: 0,
      inventory,
      equipment,
      teleportUnlocked: false,
      scrollBought: false,
    },
  });
  walking(w); // NPCs only start chasing players that do not stand still
  return w;
}

function run(w: World, ms: number) {
  for (let t = 0; t < ms; t += 50) w.tick(50);
}

describe("the Giant", () => {
  it("is fast, has an aggro range of 200 and spares players wearing the Giant's Ring", () => {
    expect([GIANT.speed, GIANT.aggroRange, GIANT.leashRange, GIANT.spares]).toEqual([300, 200, 400, "giantsRing"]);
  });

  it("chases a player who does not wear the ring and kills them", () => {
    const w = world(["giantsRing", ...emptyInventory().slice(1)]);
    w.spawnNpcAt(GIANT, CENTER + 180, CENTER);
    run(w, 3000);
    expect(w.hasBall("a") && hp(w) > 0).toBe(false);
  });

  it("does not chase a player wearing the ring, and touching him starts no fight", () => {
    const w = world(emptyInventory(), WORN);
    const giant = w.spawnNpcAt(GIANT, CENTER + 150, CENTER);
    run(w, 2000);
    const g = w.snapshot().find((b) => b.id === giant)!;
    expect([g.x, g.y]).toEqual([CENTER + 150, CENTER]);
    // Walk into him.
    holdKeys(w, "a", { up: false, down: false, left: false, right: true });
    run(w, 1500);
    expect(pos(w).x).toBeGreaterThan(CENTER + 200); // right through him
    holdKeys(w, "a", { up: false, down: false, left: true, right: false });
    while (pos(w).x > CENTER + 150) w.tick(50);
    holdKeys(w, "a", { up: false, down: false, left: false, right: false });
    const health = hp(w);
    const giantHealth = w.snapshot().find((b) => b.id === giant)!.health;
    run(w, 2000);
    expect([hp(w), w.snapshot().find((b) => b.id === giant)!.health]).toEqual([health, giantHealth]);
  });
});

describe("the pass of the Giant, on the real map", () => {
  const home = FRELYORD_MAP.markers.find((m) => m.type === "giantSpawn")!;
  const [homeX, homeY] = [tileCenter(home.tileX), tileCenter(home.tileY)];
  /** The middle of the corridor, and x on the stone at both ends of it: west leads to the altar. */
  const middle = homeY + 55;
  const east = homeX + 220;
  const west = homeX - 190;
  const giantOf = (w: World) => w.snapshot().find((b) => b.name === "Giant")!;

  function passWorld(players: { id: string; x: number; y?: number; ring?: boolean }[]): World {
    const w = new World(Math.random, FRELYORD_MAP, "frelyord");
    w.spawnNpcAt(GIANT, homeX, homeY);
    for (const { id, x, y = middle, ring } of players) {
      w.addPlayer(id, `Player ${id}`, {
        progress: {
          styleXp: allStyles(perElement(xpForLevel(99))),
          unlockedSpells: [],
          element: "nature",
          mapId: "frelyord",
          position: { x, y },
          health: null,
          coins: 0,
          inventory: emptyInventory(),
          equipment: ring ? WORN : {},
          teleportUnlocked: true,
          scrollBought: true,
        },
      });
      walking(w, id); // NPCs only start chasing players that do not stand still
    }
    return w;
  }
  const keys = (dx: number, dy: number) => ({ up: dy < 0, down: dy > 0, left: dx < 0, right: dx > 0 });

  it("nobody gets past him without the ring, from either side, however they run", () => {
    for (const [from, to] of [[east, west], [west, east]]) {
      const forward = Math.sign(to - from);
      // Straight on, along either wall, weaving, and going back and forth to lure him.
      const ways: ((t: number) => [number, number])[] = [
        () => [forward, 0],
        () => [forward, -1],
        () => [forward, 1],
        (t) => [forward, t % 400 < 200 ? -1 : 1],
        (t) => [t % 1200 < 800 ? forward : -forward, t % 600 < 300 ? -1 : 1],
        (t) => [t % 3000 < 1800 ? forward : -forward, 0],
      ];
      for (const way of ways) {
        for (const y of [middle - 18, middle + 18]) {
          const w = passWorld([{ id: "a", x: from, y }]);
          expect(Math.abs(pos(w).x - from)).toBeLessThan(1); // not put somewhere else
          let hit = false;
          let left = Infinity;
          for (let t = 0; t < 6000 && w.hasBall("a"); t += 50) {
            w.debug.heal("a"); // also who does not die from him cannot pass
            const health = hp(w);
            holdKeys(w, "a", keys(...way(t)));
            w.tick(50);
            hit ||= !w.hasBall("a");
            if (hit && !w.hasBall("a")) break;
            hit ||= hp(w) < health;
            left = Math.min(left, (to - pos(w).x) * forward);
          }
          expect(left).toBeGreaterThan(60);
          if (way === ways[0]) expect(hit).toBe(true); // he can reach the player
        }
      }
    }
  }, 20_000);

  it("who wears the ring walks past him, also while he chases somebody else", () => {
    const alone = passWorld([{ id: "a", x: east, ring: true }]);
    holdKeys(alone, "a", keys(-1, 0));
    run(alone, 2600);
    expect(pos(alone).x).toBeLessThan(west);
    expect([giantOf(alone).x, giantOf(alone).y]).toEqual([homeX, homeY]);

    const together = passWorld([{ id: "a", x: east, ring: true }, { id: "b", x: east - 80 }]);
    for (let t = 0; t < 2600; t += 50) {
      together.debug.heal("b");
      if (t === 1000) holdKeys(together, "a", keys(-1, 0));
      together.tick(50);
    }
    run(together, 1000);
    expect(pos(together).x).toBeLessThan(west);
  });

  it("a friend in front of his niche does not keep him in", () => {
    const w = passWorld([{ id: "a", x: homeX, y: homeY + 37, ring: true }, { id: "b", x: east }]);
    holdKeys(w, "b", keys(-1, 0));
    for (let t = 0; t < 5000 && w.hasBall("b"); t += 50) {
      w.debug.heal("b");
      w.tick(50);
      if (w.hasBall("b")) expect(pos(w, "b").x).toBeGreaterThan(homeX);
    }
  });

  it("he goes home when the player is gone, and the way is free again", () => {
    const w = passWorld([{ id: "b", x: east - 80 }]);
    run(w, 600);
    expect(giantOf(w).x).toBeGreaterThan(homeX + 50);
    w.removePlayer("b");
    run(w, 5000);
    expect([giantOf(w).x, giantOf(w).y]).toEqual([homeX, homeY]);
  });
});

describe("the Giant's Ring", () => {
  /** The players near the center defeat a Baby Giant. */
  function defeatBabyGiant(w: World, babyGiant: NpcType = type("Baby Giant")) {
    const id = w.spawnNpcAt({ ...babyGiant, stats: { ...babyGiant.stats, maxHealth: 1, attack: 0 } }, CENTER + 15, CENTER);
    w.aim("a", { x: CENTER + 15, y: CENTER });
    for (let i = 0; i < 40 && w.hasBall(id); i++) w.tick(50);
    expect(w.hasBall(id)).toBe(false);
  }

  it("comes from the Baby Giant: who fought it gets one, once, and another after dropping it", () => {
    const w = world();
    defeatBabyGiant(w);
    expect(w.possessions("a")!.inventory.filter((i) => i === "giantsRing")).toHaveLength(1);
    expect(w.ownState("a")!.events).toContainEqual({ type: "questNews", text: "You found the Giant's Ring! Wear it, and the Giant in Giant's Reach will know it." });
    defeatBabyGiant(w);
    expect(w.possessions("a")!.inventory.filter((i) => i === "giantsRing")).toHaveLength(1);
    w.items.useItem("a", w.possessions("a")!.inventory.indexOf("giantsRing"));
    defeatBabyGiant(w); // no second one for who wears it
    expect(w.possessions("a")!.inventory).not.toContain("giantsRing");
    w.items.unequip("a", "ring");
    const slot = w.possessions("a")!.inventory.indexOf("giantsRing");
    w.items.dropItem("a", slot);
    expect(w.possessions("a")!.inventory[slot]).toBeNull();
    defeatBabyGiant(w);
    expect(w.possessions("a")!.inventory).toContain("giantsRing");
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
