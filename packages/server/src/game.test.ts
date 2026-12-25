import { walking } from "./testWorld";
import { meleeOnly } from "@prymoris/shared";
import { describe, it, expect } from "vitest";
import { emptyInventory, tileCenter } from "@prymoris/shared";
import { Game } from "./game";
import { GOBLIN, mapFromRows } from "./testBalls";

/** Town: the Wizard ("x") 2 tiles above the player spawn ("P"), so a new player is near it. */
const TOWN = mapFromRows(["ggggggg", "gggxggg", "ggggggg", "gggPggg", "ggggggg"]);
/** World: 20 x 20 tiles, the Wizard in the top left corner, the player spawn far from it. */
const WORLD = mapFromRows(
  Array.from({ length: 20 }, (_, y) =>
    Array.from({ length: 20 }, (_, x) => (x === 2 && y === 2 ? "x" : x === 15 && y === 15 ? "P" : "g")).join(""),
  ),
);

function testGame(): Game {
  return new Game(() => 0, { frelyord: WORLD, town: TOWN });
}

describe("Game", () => {
  it("has one World per map, each with its own Wizard", () => {
    const game = testGame();
    expect(game.worlds.frelyord.mapId).toBe("frelyord");
    expect(game.worlds.town.mapId).toBe("town");
    for (const w of [game.worlds.frelyord, game.worlds.town]) expect(w.snapshot().filter((b) => b.name === "Wizard")).toHaveLength(1);
  });

  it("a new player starts in the starter town", () => {
    const game = testGame();
    game.addPlayer("a", "Alice");
    expect(game.mapOf("a")).toBe("town");
    expect(game.progress("a")).toMatchObject({ mapId: "town", position: { x: tileCenter(3), y: tileCenter(3) } });
  });

  it("near a Wizard a player teleports to the player spawn of the other map, and back", () => {
    const game = testGame();
    game.addPlayer("a", "Alice", { progress: { ...fakeProgress(), teleportUnlocked: true } });
    game.damage("a", 30);
    game.unlockSpell("a", "fire");
    const before = game.progress("a")!;

    expect(game.teleport("a")).toBe(true);
    expect(game.mapOf("a")).toBe("frelyord");
    expect(game.worlds.town.hasBall("a")).toBe(false);
    // Everything stays as it was, except the map and the position.
    expect(game.progress("a")).toEqual({ ...before, mapId: "frelyord", position: { x: tileCenter(15), y: tileCenter(15) } });

    // In Frelyord the player spawn is far from the Wizard: no teleporting from there.
    expect(game.teleport("a")).toBe(false);
    expect(game.mapOf("a")).toBe("frelyord");
  });

  it("not before teleporting is unlocked: the player is told to buy a teleport scroll, or to use the one it has", () => {
    const game = testGame();
    game.addPlayer("a", "Alice");
    expect(game.teleport("a")).toBe(false);
    expect(game.mapOf("a")).toBe("town");
    expect(game.ownState("a")!.events).toEqual([{ type: "notice", text: "Buy a teleport scroll from the Wizard first." }]);

    const inventory = emptyInventory();
    inventory[3] = "teleportScroll";
    game.addPlayer("b", "Bob", { progress: { ...fakeProgress(), mapId: "town", position: null, teleportUnlocked: false, inventory } });
    expect(game.teleport("b")).toBe(false);
    expect(game.ownState("b")!.events).toEqual([{ type: "notice", text: "Click the teleport scroll in your inventory first." }]);
  });

  it("only near a Wizard: from Frelyord next to its Wizard back to the town", () => {
    const town = mapFromRows(["gggggggggg", "gxgggggggP", "gggggggggg"]); // spawn far from the Wizard
    const world = mapFromRows(["ggggg", "gxgPg", "ggggg"]); // spawn next to the Wizard
    const game = new Game(() => 0, { frelyord: world, town });
    game.addPlayer("a", "Alice", { progress: { ...fakeProgress(), teleportUnlocked: true } });
    expect(game.teleport("a")).toBe(false);
    expect(game.mapOf("a")).toBe("town");

    game.addPlayer("b", "Bob", { progress: { ...fakeProgress(), mapId: "frelyord", position: null, teleportUnlocked: true } });
    expect(game.teleport("b")).toBe(true);
    expect(game.mapOf("b")).toBe("town");
    expect(game.progress("b")!.position).toEqual({ x: tileCenter(9), y: tileCenter(1) });
  });

  it("an NPC that had aggro on a teleported player lets go of it", () => {
    const world = mapFromRows(["ggggggggggg", "gxgPggggggg", "ggggggggggg"]);
    const game = new Game(() => 0, { frelyord: world, town: TOWN });
    game.addPlayer("a", "Alice", { progress: { ...fakeProgress(), mapId: "frelyord", position: null, teleportUnlocked: true } });
    walking(game.worlds.frelyord); // NPCs only start chasing players that do not stand still
    const goblin = game.worlds.frelyord.spawnNpcAt(GOBLIN, tileCenter(3) + 60, tileCenter(1));
    game.tick(50);
    const chasing = () => game.worlds.frelyord.snapshot().find((b) => b.id === goblin)!;
    const home = tileCenter(3) + 60;
    expect(chasing().x).toBeLessThan(home);
    expect(game.teleport("a")).toBe(true);
    for (let i = 0; i < 40; i++) game.tick(50);
    expect(chasing().x).toBeCloseTo(home);
  });

  it("names are unique over both maps", () => {
    const game = testGame();
    game.addPlayer("a", "Alice", { progress: { ...fakeProgress(), mapId: "frelyord", position: null } });
    expect(game.addPlayer("b", "Alice")).toEqual({ ok: false, error: "taken" });
    expect(game.validatePlayerName("Alice")).toEqual({ ok: false, error: "taken" });
  });

  it("gives the state of every map, with its map id and only its own balls", () => {
    const game = testGame();
    game.addPlayer("a", "Alice");
    const states = game.takeStates();
    expect(states.map((s) => s.mapId)).toEqual(["frelyord", "town", "smithy", "kitchen", "bank", "store", "barracks"]);
    expect(states[1].balls.some((b) => b.id === "a")).toBe(true);
    expect(states[0].balls.some((b) => b.id === "a")).toBe(false);
  });
});

function fakeProgress() {
  return {
    styleXp: meleeOnly({ earth: 0, fire: 0, ice: 0, lava: 0, nature: 0, air: 0, water: 0 }),
    unlockedSpells: [],
    element: "fire" as const,
    mapId: "town" as const,
    position: null,
    health: null,
    coins: 0,
    inventory: emptyInventory(),
    teleportUnlocked: false,
    scrollBought: false,
  };
}
