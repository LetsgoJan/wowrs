import { describe, it, expect } from "vitest";
import {
  ALTAR_RADIUS,
  BALL_RADIUS,
  WORK_OBJECTS,
  ELEMENTS,
  NO_INPUT,
  NPC_TYPES,
  tileCenter,
} from "@wowrs/shared";
import { holdKeys } from "./testKeys";
import { mapFromRows } from "./testBalls";
import { testWorld, pos } from "./testWorld";
import { World } from "./world";

describe("World: altars", () => {
  // 60 x 21 tiles of ground: the player spawn at tile (10, 10), a nature altar at (30, 10).
  const rows = Array.from({ length: 21 }, (_, y) =>
    Array.from({ length: 60 }, (_, x) => (y === 10 && x === 10 ? "P" : y === 10 && x === 30 ? "A" : "g")).join(""),
  );
  const map = mapFromRows(rows);
  const altarX = tileCenter(30);

  it("blocks players: they stop against the round stone", () => {
    const world = testWorld(undefined, map);
    world.addPlayer("a", "Alice");
    holdKeys(world, "a", { ...NO_INPUT, right: true });
    for (let i = 0; i < 40; i++) world.tick(50);
    expect(pos(world).x).toBeCloseTo(altarX - ALTAR_RADIUS - BALL_RADIUS);
    expect(pos(world).y).toBeCloseTo(tileCenter(10));
  });

  it("lets players slide around it", () => {
    const world = testWorld(undefined, map);
    world.addPlayer("a", "Alice");
    holdKeys(world, "a", { ...NO_INPUT, right: true, down: true });
    for (let i = 0; i < 4; i++) world.tick(50); // a little below the middle line
    holdKeys(world, "a", { ...NO_INPUT, right: true });
    for (let i = 0; i < 60; i++) world.tick(50);
    expect(pos(world).x).toBeGreaterThan(altarX + ALTAR_RADIUS);
  });

  it("blocks NPCs", () => {
    const world = testWorld(undefined, map);
    world.addPlayer("a", "Alice");
    // A Goblin on the other side of the altar, chasing the player through it.
    const goblin = NPC_TYPES.find((t) => t.name === "Goblin")!;
    const npc = world.spawnNpcAt({ ...goblin, aggroRange: 1000, leashRange: 2000 }, altarX + 40, tileCenter(10));
    for (let i = 0; i < 20; i++) {
      world.tick(50);
      const n = world.snapshot().find((b) => b.id === npc);
      if (!n) break;
      expect(Math.hypot(n.x - altarX, n.y - tileCenter(10))).toBeGreaterThanOrEqual(ALTAR_RADIUS + goblin.radius - 1e-6);
    }
  });
});

describe("World: elemental spells", () => {
  // 60 x 21 tiles of ground: the player spawn at tile (10, 10), a nature altar at (30, 10) and
  // the wizard spawn at (10, 6), 40 units above the player spawn.
  const rows = Array.from({ length: 21 }, (_, y) =>
    Array.from({ length: 60 }, (_, x) =>
      y === 10 && x === 10 ? "P" : y === 10 && x === 30 ? "A" : y === 6 && x === 10 ? "x" : "g",
    ).join(""),
  );
  const map = mapFromRows(rows);
  const spells = (world: World, id = "a") => world.snapshot().find((b) => b.id === id)!.availableSpells;
  const element = (world: World, id = "a") => world.snapshot().find((b) => b.id === id)!.element;
  const other = (world: World) => ELEMENTS.find((e) => e !== element(world))!;

  it("are all locked for a new player, who cannot switch to them, but keeps a random element", () => {
    const world = testWorld(undefined, map);
    world.addPlayer("a", "Alice");
    expect(spells(world)).toEqual([]);
    const start = element(world);
    world.setElement("a", other(world));
    expect(element(world)).toBe(start);
  });

  it("are unlocked one by one by touching their altar, for good", () => {
    const world = testWorld(undefined, map);
    world.addPlayer("a", "Alice");
    holdKeys(world, "a", { ...NO_INPUT, right: true });
    for (let i = 0; i < 40; i++) world.tick(50); // against the altar
    expect(spells(world)).toEqual(["nature"]);
    holdKeys(world, "a", { ...NO_INPUT, left: true });
    for (let i = 0; i < 20; i++) world.tick(50); // away from it again
    expect(spells(world)).toEqual(["nature"]);
    world.setElement("a", "nature");
    expect(element(world)).toBe("nature");
  });

  it("are all available near the Wizard, and only then", () => {
    const world = testWorld(undefined, map);
    world.addPlayer("a", "Alice");
    const wizardId = world.spawnWizards()[0];
    const wizard = world.snapshot().find((b) => b.id === wizardId)!;
    expect(wizard).toMatchObject({ name: "Wizard", isNpc: true, friendly: true, availableSpells: [] });
    expect(wizard.x).toBe(tileCenter(10));
    expect(wizard.y).toBe(tileCenter(6));
    // The player spawns within WIZARD_RANGE of the Wizard.
    expect(spells(world)).toEqual([...ELEMENTS]);
    const target = other(world);
    world.setElement("a", target);
    expect(element(world)).toBe(target);
    // Walking away locks them again; the active element stays.
    holdKeys(world, "a", { ...NO_INPUT, down: true });
    for (let i = 0; i < 10; i++) world.tick(50);
    expect(spells(world)).toEqual([]);
    expect(element(world)).toBe(target);
    world.setElement("a", ELEMENTS.find((e) => e !== target)!);
    expect(element(world)).toBe(target);
  });

  it("the Wizard cannot be fought and does not move", () => {
    const world = testWorld(undefined, map);
    world.addPlayer("a", "Alice");
    const wizardId = world.spawnWizards()[0];
    holdKeys(world, "a", { ...NO_INPUT, up: true }); // walk into the Wizard
    for (let i = 0; i < 20; i++) world.tick(50);
    const [player, wizard] = [world.snapshot().find((b) => b.id === "a")!, world.snapshot().find((b) => b.id === wizardId)!];
    expect(player.inCombat).toBe(false);
    expect(wizard.inCombat).toBe(false);
    expect(player.health).toBe(player.maxHealth);
    expect(wizard.y).toBe(tileCenter(6));
    expect(player.y).toBeCloseTo(wizard.y + 2 * BALL_RADIUS); // blocked by it
  });
});

describe("World: work objects", () => {
  // The player spawn at tile (10, 10), a choppable tree at (30, 10) and an ice spot at (20, 10).
  const rows = Array.from({ length: 21 }, (_, y) =>
    Array.from({ length: 60 }, (_, x) => (y === 10 && x === 10 ? "P" : y === 10 && x === 30 ? "%" : y === 10 && x === 20 ? "@" : "g")).join(""),
  );
  const map = mapFromRows(rows);

  it("a choppable tree blocks players like an altar; an ice spot does not", () => {
    const world = testWorld(undefined, map);
    world.addPlayer("a", "Alice");
    holdKeys(world, "a", { ...NO_INPUT, right: true });
    for (let i = 0; i < 60; i++) world.tick(50);
    expect(pos(world).x).toBeCloseTo(tileCenter(30) - WORK_OBJECTS.choppableTree.radius - BALL_RADIUS);
  });

  it("every work object is a work spot of its job", () => {
    const world = testWorld(undefined, map);
    expect(world.jobs.spots().map((s) => s.job).sort()).toEqual(["iceSawing", "woodcutting"]);
  });
});

describe("World: dropping items", () => {
  it("Shift + click on a slot throws its item away; other slots stay", () => {
    const world = testWorld();
    world.addPlayer("a", "Alice");
    const ball = world.takePlayer("a")!;
    ball.inventory![0] = "log";
    ball.inventory![1] = "fish";
    world.putPlayerOnSpawn(ball);
    world.dropItem("a", 0);
    world.dropItem("a", 99);
    expect(world.possessions("a")!.inventory.slice(0, 2)).toEqual([null, "fish"]);
  });
});

describe("World: player info for the chat", () => {
  it("gives the name and active element of a player, and nothing for NPCs or unknown ids", () => {
    const world = testWorld();
    world.addPlayer("a", "Alice");
    world.setElement("a", "water");
    world.unlockSpell("a", "water");
    world.setElement("a", "water");
    expect(world.playerInfo("a")).toEqual({ name: "Alice", element: "water" });
    const [wizard] = world.spawnWizards();
    expect(world.playerInfo(wizard)).toBeUndefined();
    expect(world.playerInfo("nobody")).toBeUndefined();
  });
});
