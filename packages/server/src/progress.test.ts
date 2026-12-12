import { describe, it, expect } from "vitest";
import { DEFAULT_PLAYER_STATS, ELEMENTS, perElement, playerMaxHealth, tileCenter, xpForLevel } from "@wowrs/shared";
import { GOBLIN, mapFromRows, openMap } from "./testBalls";
import { World } from "./world";
import { parseProgress, type SavedProgress } from "./progress";

const MAP = openMap(20);
const SPAWN = { x: tileCenter(10), y: tileCenter(10) };

function saved(overrides: Partial<SavedProgress> = {}): SavedProgress {
  return {
    elementXp: { ...perElement(0), fire: xpForLevel(10) },
    unlockedSpells: ["fire", "ice"],
    element: "fire",
    mapId: "world",
    position: { x: 55, y: 65 },
    health: 80,
    ...overrides,
  };
}

describe("saved progress in the world", () => {
  it("a new character gets nothing extra: 0 XP, no spells, the spawn and full health", () => {
    const world = new World(() => 0, MAP);
    world.addPlayer("a", "Alice");
    expect(world.progress("a")).toEqual({
      elementXp: perElement(0),
      unlockedSpells: [],
      element: ELEMENTS[0],
      mapId: "world",
      position: SPAWN,
      health: DEFAULT_PLAYER_STATS.maxHealth,
    });
  });

  it("a returning character gets back its XP, spells, element, position and health", () => {
    const world = new World(Math.random, MAP);
    world.addPlayer("a", "Alice", { progress: saved() });
    expect(world.progress("a")).toEqual(saved());
    const ball = world.snapshot()[0];
    expect(ball.elementLevels.fire).toBe(10);
    expect(ball.maxHealth).toBe(playerMaxHealth(16));
    expect(ball.availableSpells).toEqual(["fire", "ice"]);
  });

  it("health is at most the max health", () => {
    const world = new World(Math.random, MAP);
    world.addPlayer("a", "Alice", { progress: saved({ health: 10_000 }) });
    expect(world.progress("a")!.health).toBe(playerMaxHealth(16));
  });

  it("no saved position or health (after dying): the spawn with full health", () => {
    const world = new World(Math.random, MAP);
    world.addPlayer("a", "Alice", { progress: saved({ position: null, health: null }) });
    expect(world.progress("a")!.position).toEqual(SPAWN);
    expect(world.progress("a")!.health).toBe(playerMaxHealth(16));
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

  it("a dying character keeps XP, spells and element; it goes back to the starter town with full health", () => {
    const world = new World(Math.random, MAP);
    world.addPlayer("a", "Alice", { progress: saved() });
    world.damage("a", 10_000);
    expect(world.progress("a")).toBeUndefined();
    expect(world.takePlayerDeaths()).toEqual([
      { name: "Alice", progress: saved({ mapId: "town", position: null, health: null }) },
    ]);
    expect(world.takePlayerDeaths()).toEqual([]);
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
    expect(parseProgress(JSON.stringify(saved()), "water")).toEqual(saved());
  });

  it("gives a fresh start for corrupt or missing data", () => {
    const fresh = { elementXp: perElement(0), unlockedSpells: [], element: "water", mapId: "town", position: null, health: null };
    expect(parseProgress("not json", "water")).toEqual(fresh);
    expect(parseProgress("{}", "water")).toEqual(fresh);
    expect(parseProgress("[1,2]", "water")).toEqual(fresh);
  });

  it("drops invalid fields", () => {
    const raw = {
      elementXp: { fire: -5, ice: "x", water: 100 },
      unlockedSpells: ["fire", "banana", 3],
      element: "banana",
      position: { x: "1", y: 2 },
      health: 0,
    };
    expect(parseProgress(JSON.stringify(raw), "nature")).toEqual({
      elementXp: { ...perElement(0), water: 100 },
      unlockedSpells: ["fire"],
      element: "nature",
      mapId: "town",
      position: null,
      health: null,
    });
  });

  it("a save from before there were two maps is on the world map, unless it had no position", () => {
    const { mapId: _, ...old } = saved();
    expect(parseProgress(JSON.stringify(old), "water").mapId).toBe("world");
    expect(parseProgress(JSON.stringify({ ...old, position: null }), "water").mapId).toBe("town");
    expect(parseProgress(JSON.stringify({ ...old, mapId: "moon" }), "water").mapId).toBe("world");
    expect(parseProgress(JSON.stringify(saved({ mapId: "town" })), "water").mapId).toBe("town");
  });
});
