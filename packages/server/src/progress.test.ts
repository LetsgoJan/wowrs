import { describe, it, expect } from "vitest";
import { meleeOnly } from "@prymoris/shared";
import { DEFAULT_PLAYER_STATS, emptyInventory, perElement, playerMaxHealth, tileCenter, xpForLevel } from "@prymoris/shared";
import { GOBLIN, mapFromRows, openMap } from "./testBalls";
import { World } from "./world";
import { TOWN_LAYOUT_2_SHIFT, TOWN_LAYOUT_3_SHIFT, TOWN_LAYOUT_4_SHIFT, TOWN_LAYOUT_5_SHIFT, toLayout6, parseProgress, serializeProgress, type SavedProgress } from "./progress";

const MAP = openMap(20);
const SPAWN = { x: tileCenter(10), y: tileCenter(10) };

function saved(overrides: Partial<SavedProgress> = {}): SavedProgress {
  return {
    styleXp: meleeOnly({ ...perElement(0), fire: xpForLevel(10) }),
    unlockedSpells: ["fire", "ice"],
    element: "fire",
    mapId: "frelyord",
    position: { x: 55, y: 65 },
    health: 80,
    coins: 1234,
    inventory: emptyInventory(),
    teleportUnlocked: false,
    scrollBought: false,
    ...overrides,
  };
}

describe("saved progress in the world", () => {
  it("a new character gets nothing extra: 0 XP, no spells, the spawn and full health", () => {
    const world = new World(() => 0, MAP);
    world.addPlayer("a", "Alice");
    expect(world.progress("a")).toEqual({
      styleXp: meleeOnly(perElement(0)),
      unlockedSpells: [],
      element: "earth",
      mapId: "frelyord",
      position: SPAWN,
      health: DEFAULT_PLAYER_STATS.maxHealth,
      coins: 0,
      inventory: emptyInventory(),
      teleportUnlocked: false,
      scrollBought: false,
    });
  });

  it("a returning character gets back its XP, spells, element, position, health, coins and inventory", () => {
    const world = new World(Math.random, MAP);
    world.addPlayer("a", "Alice", { progress: saved() });
    expect(world.progress("a")).toEqual(saved());
    const ball = world.snapshot()[0];
    expect(ball.elementLevels.fire).toBe(10);
    expect(ball.maxHealth).toBe(playerMaxHealth(30));
    expect(ball.availableSpells).toEqual(["fire", "ice"]);
  });

  it("health is at most the max health", () => {
    const world = new World(Math.random, MAP);
    world.addPlayer("a", "Alice", { progress: saved({ health: 10_000 }) });
    expect(world.progress("a")!.health).toBe(playerMaxHealth(30));
  });

  it("no saved position or health (after dying): the spawn with full health", () => {
    const world = new World(Math.random, MAP);
    world.addPlayer("a", "Alice", { progress: saved({ position: null, health: null }) });
    expect(world.progress("a")!.position).toEqual(SPAWN);
    expect(world.progress("a")!.health).toBe(playerMaxHealth(30));
  });

  it("an invalid saved position (outside the map or blocking terrain) becomes the spawn", () => {
    const map = mapFromRows(["ggg", "gPr", "ggg"]);
    for (const position of [{ x: -5, y: 15 }, { x: 15, y: 300 }, { x: tileCenter(2), y: tileCenter(1) }]) {
      const world = new World(Math.random, map);
      world.addPlayer("a", "Alice", { progress: saved({ position }) });
      expect(world.progress("a")!.position).toEqual({ x: tileCenter(1), y: tileCenter(1) });
    }
  });

  it("does not save the spells that are only available near the Wizard", () => {
    const world = new World(Math.random, mapFromRows(["gggg", "gPgx", "gggg"]));
    world.spawnWizards();
    world.addPlayer("a", "Alice");
    expect(world.snapshot().find((b) => b.id === "a")!.availableSpells.length).toBe(7);
    expect(world.progress("a")!.unlockedSpells).toEqual([]);
  });

  it("a dying character keeps XP, spells, element, coins and inventory; it goes back to the starter town with full health", () => {
    const world = new World(Math.random, MAP);
    world.addPlayer("a", "Alice", { progress: saved() });
    world.damage("a", 10_000);
    expect(world.progress("a")).toBeUndefined();
    expect(world.takePlayerDeaths()).toEqual([
      { id: "a", mapId: "frelyord", ...saved().position!, name: "Alice", progress: saved({ mapId: "town", position: null, health: null, counts: { deaths: 1 } }) },
    ]);
    expect(world.takePlayerDeaths()).toEqual([]);
  });

  it("tells a player its coins and inventory, and nobody else's", () => {
    const world = new World(Math.random, MAP);
    world.addPlayer("a", "Alice", { progress: saved() });
    const id = world.spawnNpcAt(GOBLIN, 50, 50);
    expect(world.possessions("a")).toEqual({ coins: 1234, inventory: emptyInventory(), equipment: {}, teleportUnlocked: false, scrollBought: false, bank: null });
    expect(world.possessions(id)).toBeUndefined();
    expect(world.possessions("nobody")).toBeUndefined();
    expect(world.snapshot().some((b) => "coins" in b || "bank" in b)).toBe(false);
  });

  it("dead NPCs are not player deaths", () => {
    const world = new World(Math.random, MAP);
    const id = world.spawnNpcAt(GOBLIN, 50, 50);
    world.damage(id, 10_000);
    expect(world.hasBall(id)).toBe(false);
    expect(world.takePlayerDeaths()).toEqual([]);
  });
});

describe("parseProgress", () => {
  it("reads back what was saved", () => {
    expect(parseProgress(serializeProgress(saved()), "water")).toEqual(saved());
    expect(parseProgress(serializeProgress(saved({ mapId: "town" })), "water")).toEqual(saved({ mapId: "town" }));
    expect(parseProgress(serializeProgress(saved({ explored: "00ff10" })), "water")).toEqual(saved({ explored: "00ff10" }));
    expect(parseProgress(serializeProgress({ ...saved(), explored: "not hex" } as SavedProgress), "water")).toEqual(saved());
    const tutorial = { fishing: { made: 5, handedIn: 2 } };
    expect(parseProgress(serializeProgress(saved({ tutorial })), "water")).toEqual(saved({ tutorial }));
    expect(parseProgress(serializeProgress({ ...saved(), tutorial: "x" } as unknown as SavedProgress), "water")).toEqual(saved());
  });

  it("moves a position in the starter town saved before it grew to the same spot in the new town", () => {
    const old = JSON.stringify(saved({ mapId: "town", position: { x: 100, y: 200 } }));
    expect(parseProgress(old, "water").position).toEqual(toLayout6({ x: 100 + TOWN_LAYOUT_2_SHIFT.x + TOWN_LAYOUT_3_SHIFT.x + TOWN_LAYOUT_4_SHIFT.x, y: 200 + TOWN_LAYOUT_2_SHIFT.y + TOWN_LAYOUT_5_SHIFT.y }));
    const layout2 = JSON.stringify({ ...saved({ mapId: "town", position: { x: 100, y: 200 } }), townLayout: 2 });
    expect(parseProgress(layout2, "water").position).toEqual(toLayout6({ x: 100 + TOWN_LAYOUT_3_SHIFT.x + TOWN_LAYOUT_4_SHIFT.x, y: 200 + TOWN_LAYOUT_5_SHIFT.y }));
    const layout3 = JSON.stringify({ ...saved({ mapId: "town", position: { x: 100, y: 200 } }), townLayout: 3 });
    expect(parseProgress(layout3, "water").position).toEqual(toLayout6({ x: 100 + TOWN_LAYOUT_4_SHIFT.x, y: 200 + TOWN_LAYOUT_5_SHIFT.y }));
    const layout4 = JSON.stringify({ ...saved({ mapId: "town", position: { x: 100, y: 200 } }), townLayout: 4 });
    expect(parseProgress(layout4, "water").position).toEqual(toLayout6({ x: 100, y: 200 + TOWN_LAYOUT_5_SHIFT.y }));
    // Layout 6: the town went its own way, and the rest of the land another.
    const layout5 = (x: number, y: number) => parseProgress(JSON.stringify({ ...saved({ mapId: "town", position: { x, y } }), townLayout: 5 }), "water").position;
    expect(layout5(7665, 7015)).toEqual({ x: 14485, y: 6275 }); // in front of the Wizard, on the square
    expect(layout5(7165, 4855)).toEqual({ x: 14485, y: 4525 }); // the miner
    expect(layout5(8565, 9685)).toEqual({ x: 18365, y: 9685 }); // the fishing village
    // Not in Frelyord, and not without a position.
    expect(parseProgress(JSON.stringify(saved({ mapId: "frelyord", position: { x: 100, y: 200 } })), "water").position).toEqual({ x: 100, y: 200 });
    // Saved on the map by its old name: the same spot in Frelyord.
    const renamed = parseProgress(JSON.stringify({ ...saved({ position: { x: 100, y: 200 } }), mapId: "world" }), "water");
    expect([renamed.mapId, renamed.position]).toEqual(["frelyord", { x: 100, y: 200 }]);
    expect(parseProgress(JSON.stringify(saved({ mapId: "town", position: null })), "water").position).toBeNull();
  });

  it("gives a fresh start for corrupt or missing data", () => {
    const fresh = { styleXp: meleeOnly(perElement(0)), unlockedSpells: [], element: "water", mapId: "town", position: null, health: null, coins: 0, inventory: emptyInventory(), teleportUnlocked: false, scrollBought: false };
    expect(parseProgress("not json", "water")).toEqual(fresh);
    expect(parseProgress("{}", "water")).toEqual(fresh);
    expect(parseProgress("[1,2]", "water")).toEqual(fresh);
  });

  it("makes the XP saved before there were combat styles melee XP, and keeps the combat style", () => {
    const old = { ...saved(), styleXp: undefined, elementXp: { ...perElement(0), ice: 500 } };
    expect(parseProgress(JSON.stringify(old), "fire").styleXp).toEqual(meleeOnly({ ...perElement(0), ice: 500 }));
    const styles = { melee: perElement(1), ranged: { ...perElement(0), fire: 20 }, magic: perElement(3) };
    const read = parseProgress(serializeProgress(saved({ styleXp: styles, style: "magic" })), "fire");
    expect([read.styleXp, read.style]).toEqual([styles, "magic"]);
    expect(parseProgress(JSON.stringify({ ...saved(), style: "banana" }), "fire").style).toBeUndefined();
  });

  it("drops invalid fields", () => {
    const raw = {
      elementXp: { fire: -5, ice: "x", water: 100 }, // saved before there were combat styles
      unlockedSpells: ["fire", "banana", 3],
      element: "banana",
      position: { x: "1", y: 2 },
      health: 0,
      coins: -3,
      inventory: "full",
    };
    expect(parseProgress(JSON.stringify(raw), "nature")).toEqual({
      styleXp: meleeOnly({ ...perElement(0), water: 100 }),
      unlockedSpells: ["fire"],
      element: "nature",
      mapId: "town",
      position: null,
      health: null,
      coins: 0,
      inventory: emptyInventory(),
      teleportUnlocked: false,
      scrollBought: false,
    });
  });

  it("a save from before there were two maps is on the world map, unless it had no position", () => {
    const { mapId: _, ...old } = saved();
    expect(parseProgress(JSON.stringify(old), "water").mapId).toBe("frelyord");
    expect(parseProgress(JSON.stringify({ ...old, position: null }), "water").mapId).toBe("town");
    expect(parseProgress(JSON.stringify({ ...old, mapId: "moon" }), "water").mapId).toBe("frelyord");
    expect(parseProgress(JSON.stringify(saved({ mapId: "town" })), "water").mapId).toBe("town");
  });
});

describe("progress saved while air was called steam", () => {
  it("keeps everything of that element, as air", () => {
    const old = {
      styleXp: { melee: { fire: 5, steam: 100 }, ranged: { steam: 200 }, magic: {} },
      unlockedSpells: ["fire", "steam"],
      element: "steam",
      pet: "steam",
      inventory: [{ type: "steamGloves", count: 1 }, "steamGloves"],
    };
    const now = JSON.parse(JSON.stringify(old).replaceAll("steam", "air"));
    const progress = parseProgress(JSON.stringify(old), "fire");
    expect(progress).toEqual(parseProgress(JSON.stringify(now), "fire"));
    expect([progress.styleXp.melee.air, progress.styleXp.ranged.air, progress.element, progress.pet]).toEqual([100, 200, "air", "air"]);
    expect(progress.unlockedSpells).toEqual(["fire", "air"]);
    expect(JSON.stringify(progress.inventory)).toContain("airGloves");
    expect(serializeProgress(progress)).not.toContain("steam");
  });

  it("also from before there were combat styles", () => {
    expect(parseProgress('{"elementXp":{"steam":70}}', "fire").styleXp.melee.air).toBe(70);
  });
});
