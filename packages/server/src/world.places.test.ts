import { describe, it, expect } from "vitest";
import {
  ALTAR_RADIUS,
  ALTAR_UNLOCK_MS,
  BALL_RADIUS,
  WORK_OBJECTS,
  ELEMENTS,
  NO_INPUT,
  NPC_TYPES,
  tileCenter,
} from "@prymoris/shared";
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

  it("are all locked for a new player, who cannot switch to them, but keeps its element", () => {
    const world = testWorld(undefined, map);
    world.addPlayer("a", "Alice");
    expect(spells(world)).toEqual([]);
    const start = element(world);
    world.setElement("a", other(world));
    expect(element(world)).toBe(start);
  });

  /** Walks player "a" against the altar and lets go of the keys there. */
  function atAltar() {
    const world = testWorld(undefined, map);
    world.addPlayer("a", "Alice");
    holdKeys(world, "a", { ...NO_INPUT, right: true });
    for (let i = 0; i < 40; i++) world.tick(50); // against the altar, still walking
    expect(spells(world)).toEqual([]);
    holdKeys(world, "a", NO_INPUT);
    return world;
  }
  const unlocking = (world: World) => world.snapshot().find((b) => b.id === "a")!.unlocking;

  it("are unlocked one by one by standing still against their altar for ALTAR_UNLOCK_MS, for good", () => {
    const world = atAltar();
    world.tick(50);
    expect(unlocking(world)).toMatchObject({ element: "nature" });
    for (let t = 50; t < ALTAR_UNLOCK_MS - 100; t += 50) world.tick(50);
    expect(spells(world)).toEqual([]);
    expect(unlocking(world)!.progress).toBeGreaterThan(0.8);
    for (let i = 0; i < 4; i++) world.tick(50);
    expect(spells(world)).toEqual(["nature"]);
    expect(unlocking(world)).toBeUndefined();
    holdKeys(world, "a", { ...NO_INPUT, left: true });
    for (let i = 0; i < 20; i++) world.tick(50); // away from it again
    expect(spells(world)).toEqual(["nature"]);
    world.setElement("a", "nature");
    expect(element(world)).toBe("nature");
  });

  it("walking or damage stops the unlock: it starts over, and the player is told why", () => {
    const world = atAltar();
    for (let t = 0; t < ALTAR_UNLOCK_MS - 300; t += 50) world.tick(50);
    world.damage("a", 1);
    world.tick(50);
    expect(unlocking(world)!.progress).toBeLessThan(0.1);
    expect(world.ownState("a")!.events).toContainEqual({ type: "notice", text: "Stand still at the altar, without taking damage, to unlock its spell." });
    for (let t = 0; t < ALTAR_UNLOCK_MS - 300; t += 50) world.tick(50);
    holdKeys(world, "a", { ...NO_INPUT, up: true });
    world.tick(50);
    holdKeys(world, "a", NO_INPUT);
    for (let t = 0; t < 400; t += 50) world.tick(50);
    expect(spells(world)).toEqual([]);
    for (let t = 0; t < ALTAR_UNLOCK_MS; t += 50) world.tick(50);
    expect(spells(world)).toEqual(["nature"]);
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
    world.ownState("a"); // forget the events so far
    world.setElement("a", ELEMENTS.find((e) => e !== target)!);
    expect(element(world)).toBe(target);
    expect(world.ownState("a")!.events).toEqual([{ type: "notice", text: "Change your element at the Wizard." }]);
    // The active element is no switch: nothing to tell.
    world.setElement("a", target);
    expect(world.ownState("a")!.events).toEqual([]);
  });

  it("the Wizard cannot be fought and does not move", () => {
    const world = testWorld(undefined, map);
    world.addPlayer("a", "Alice");
    const wizardId = world.spawnWizards()[0];
    holdKeys(world, "a", { ...NO_INPUT, up: true }); // walk into the Wizard
    world.aim("a", { x: tileCenter(5), y: tileCenter(6) }); // and swing at him
    for (let i = 0; i < 20; i++) world.tick(50);
    const [player, wizard] = [world.snapshot().find((b) => b.id === "a")!, world.snapshot().find((b) => b.id === wizardId)!];
    expect(wizard.health).toBe(wizard.maxHealth);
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
    world.items.dropItem("a", 0);
    world.items.dropItem("a", 99);
    expect(world.possessions("a")!.inventory.slice(0, 2)).toEqual([null, "fish"]);
  });
});

describe("World: moving items in the inventory", () => {
  it("moves an item to another slot and swaps two items; an unknown player changes nothing", () => {
    const world = testWorld();
    world.addPlayer("a", "Alice");
    const ball = world.takePlayer("a")!;
    ball.inventory![0] = "log";
    ball.inventory![1] = "fish";
    world.putPlayerOnSpawn(ball);
    world.items.moveItem("a", 0, 2);
    expect(world.possessions("a")!.inventory.slice(0, 3)).toEqual([null, "fish", "log"]);
    world.items.moveItem("a", 1, 2);
    world.items.moveItem("b", 0, 1);
    expect(world.possessions("a")!.inventory.slice(0, 3)).toEqual([null, "log", "fish"]);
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
