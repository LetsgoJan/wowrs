import { describe, it, expect } from "vitest";
import {
  CHEST_PLACE,
  CHEST_SYMBOLS,
  CORVIN_PLACE,
  MAPS,
  MAREN_PLACE,
  NPC_TYPES,
  RECALL_MS,
  STONE_CARVINGS,
  STONE_PLACES,
  TILE_SIZE,
  VILLAGE_DOORS,
  VILLAGE_SQUARE,
  countItem,
  emptyInventory,
  isBlocked,
  mapJobNpcs,
  tileCenter,
  type Inventory,
  type ItemType,
} from "@wowrs/shared";
import { AMBUSH, SECRET_COINS, STEP, TRUTH_XP, parseDrownedBell, startDrownedBell, type DrownedBellState } from "./drownedBell";
import { Game } from "./game";
import { beside, questPlayer, questWorld, type QuestPlayer } from "./testQuest";
import type { World } from "./world";

const nearMaren = beside(MAREN_PLACE, 30, 0);
/** In front of each door, where a player can stand. */
const FRONTS = [beside(VILLAGE_DOORS[0], 15, 22), beside(VILLAGE_DOORS[1], 0, 25), beside(VILLAGE_DOORS[2], 25, 0), beside(VILLAGE_DOORS[3], 0, -25), beside(VILLAGE_DOORS[4], 0, -25)];

describe("The Drowned Bell: a light in the window", () => {
  it("starts when the player says yes to Maren, and not before", () => {
    const p = questPlayer(questWorld(), nearMaren);
    p.act();
    p.read();
    p.choose("Not now");
    expect([p.dialog(), p.state(), p.view()]).toEqual([null, undefined, undefined]);
    p.act();
    p.read();
    p.choose("I will find your bell");
    expect(p.state()!.step).toBe(STEP.doors);
    expect(p.view()).toMatchObject({ title: "The Drowned Bell", step: 2, stepTitle: "Five Doors", finished: ["A Light in the Window"], done: false });
  });
});

describe("The Drowned Bell: five doors", () => {
  it("doors do nothing without the quest", () => {
    expect(questPlayer(questWorld(), FRONTS[0]).hint()).toBeNull();
  });

  it("every door is ticked off, three have a page for the quest log, and the fifth ends the step", () => {
    const world = questWorld();
    let p = questPlayer(world, FRONTS[0], { state: startDrownedBell(() => 0.3) });
    FRONTS.forEach((front, i) => {
      expect(p.state()!.step).toBe(STEP.doors);
      p = questPlayer(world, front);
      expect(p.hint()).toBe("Press E to knock");
      p.act();
      p.read();
      expect(p.state()!.doors).toHaveLength(i + 1);
    });
    expect(p.view()!.clues).toHaveLength(3);
    expect(p.state()!.step).toBe(STEP.corvin);
  });

  it("knocking twice on a door counts once", () => {
    const p = questPlayer(questWorld(), FRONTS[1], { state: startDrownedBell(() => 0.3) });
    for (let i = 0; i < 2; i++) {
      p.act();
      p.read();
    }
    expect(p.state()!.doors).toEqual([1]);
  });

  it("Corvin does not listen yet", () => {
    const p = questPlayer(questWorld(), beside(CORVIN_PLACE, 30, 0), { state: startDrownedBell(() => 0.3) });
    p.act();
    expect(p.dialog()!.text).toContain("does not seem to hear you");
  });
});

/** The state of a player at a step, with everything before it done. */
function at(step: number, changes: Partial<DrownedBellState> = {}): DrownedBellState {
  return { ...startDrownedBell(() => 0.3), doors: [0, 1, 2, 3, 4], pieces: step > STEP.thieves ? [0, 1, 2] : [], step, ...changes };
}

function holding(...items: (ItemType | null)[]): Inventory {
  return emptyInventory().map((_, i) => items[i] ?? null);
}
const FULL_OF_FISH: Inventory = emptyInventory().map(() => "fish");

describe("The Drowned Bell: the thirsty dead", () => {
  const nearCorvin = beside(CORVIN_PLACE, 30, 0);

  it("Corvin only talks for a barrel of ale, and takes one", () => {
    const world = questWorld();
    let p = questPlayer(world, nearCorvin, { state: at(STEP.corvin) });
    p.act();
    expect(p.dialog()!.options).toEqual(["I will find you some."]);
    p.choose(0);
    expect(p.state()!.step).toBe(STEP.corvin);
    p = questPlayer(world, nearCorvin, { inventory: holding("barrelOfAle", "barrelOfAle") });
    p.act();
    p.choose("Give him");
    expect(p.read()).toContain("sold to us");
    expect(p.inventory()).toEqual(holding(null, "barrelOfAle"));
    expect(p.state()!.step).toBe(STEP.thieves);
  });

  it("does not talk when the ale is gone by the time the player answers", () => {
    const p = questPlayer(questWorld(), nearCorvin, { state: at(STEP.corvin), inventory: holding("barrelOfAle") });
    p.act();
    p.world.dropItem("a", 0);
    p.choose("Give him");
    expect(p.state()!.step).toBe(STEP.corvin);
  });
});

describe("The Drowned Bell: three thieves", () => {
  const moor = { x: tileCenter(660), y: tileCenter(1049) };
  /** The players at this place defeat an NPC of this type. */
  function defeat(world: World, name: string, place = moor) {
    const type = NPC_TYPES.find((t) => t.name === name)!;
    const npc = world.spawnNpcAt({ ...type, stats: { ...type.stats, maxHealth: 1, attack: 0 } }, place.x + 15, place.y);
    for (let i = 0; i < 20 && world.hasBall(npc); i++) world.tick(50);
    expect(world.hasBall(npc)).toBe(false);
  }

  it("each kind has one piece, with a chance of one in three; all three end the step", () => {
    let roll = 0.9;
    const world = questWorld(() => roll);
    const p = questPlayer(world, moor, { state: at(STEP.thieves) });
    defeat(world, "Goblin");
    expect(p.state()!.pieces).toEqual([]);
    roll = 0.1;
    defeat(world, "Goblin");
    defeat(world, "Goblin"); // there is no second one
    defeat(world, "Wolf");
    expect([p.state()!.pieces, countItem(p.inventory(), "clapperPiece")]).toEqual([[0], 1]);
    defeat(world, "Crab");
    defeat(world, "Crow");
    expect([p.state()!.step, countItem(p.inventory(), "clapperPiece")]).toEqual([STEP.chest, 3]);
    world.dropItem("a", 0);
    expect(countItem(p.inventory(), "clapperPiece")).toBe(3); // it cannot be dropped
  });

  it("only on the Driftmoor Coast, only in this step, and not with a full inventory", () => {
    const world = questWorld(() => 0.1);
    const eldergrove = { x: tileCenter(300), y: tileCenter(830) };
    let p = questPlayer(world, eldergrove, { state: at(STEP.thieves) });
    defeat(world, "Goblin", eldergrove);
    expect(p.state()!.pieces).toEqual([]);
    p = questPlayer(world, moor, { inventory: FULL_OF_FISH });
    defeat(world, "Goblin");
    expect(p.state()!.pieces).toEqual([]);
    expect(world.ownState("a")!.events).toContainEqual({ type: "notice", text: "The Goblin had a piece of the clapper, but your inventory is full." });
    p = questPlayer(world, moor, { state: at(STEP.doors), inventory: emptyInventory() });
    defeat(world, "Goblin");
    expect(p.state()!.pieces).toEqual([]);
  });

  it("everybody who fought it can find a piece, not those who only watched", () => {
    const world = questWorld(() => 0.1);
    const a = questPlayer(world, moor, { state: at(STEP.thieves) });
    const b = questPlayer(world, { x: moor.x + 30, y: moor.y }, { id: "b", state: at(STEP.thieves) });
    const c = questPlayer(world, { x: moor.x, y: moor.y + 60 }, { id: "c", state: at(STEP.thieves) });
    defeat(world, "Goblin");
    expect([a, b, c].map((p) => p.state()!.pieces)).toEqual([[0], [0], []]);
  });
});

describe("The Drowned Bell: the smugglers' chest", () => {
  const nearChest = beside(CHEST_PLACE, 0, 30);
  const turn = (p: QuestPlayer, order: readonly number[]) => {
    p.act();
    for (const i of order) p.choose(CHEST_SYMBOLS[i]);
  };
  const wrong = (p: QuestPlayer) => [...p.state()!.lock].reverse();

  it("opens with the order of the pages: the bell and the verse", () => {
    const p = questPlayer(questWorld(), nearChest, { state: at(STEP.chest) });
    expect(p.hint()).toBe("Press E to turn the dials");
    turn(p, p.state()!.lock);
    expect(p.read()).toContain("first what");
    expect(p.inventory()).toContain("drownedBell");
    expect(p.state()!.step).toBe(STEP.smith);
    expect(p.view()!.clues.at(-1)!.title).toContain("verse");
  });

  it("a wrong order calls Crabs that attack; they go away when there are no players", () => {
    const world = questWorld();
    const p = questPlayer(world, nearChest, { state: at(STEP.chest) });
    const crabs = () => world.snapshot().filter((b) => b.name === "Crab");
    const health = () => world.snapshot().find((b) => b.id === "a")!.health;
    turn(p, wrong(p));
    expect(p.dialog()).toBeNull();
    expect([p.state()!.step, crabs().length]).toEqual([STEP.chest, AMBUSH.length]);
    const before = health();
    for (let i = 0; i < 60; i++) world.tick(50);
    expect(health()).toBeLessThan(before);
    questPlayer(world, MAREN_PLACE);
    world.tick(50);
    expect(crabs()).toEqual([]);
  });

  it("the ambush can be survived at an average level of 20, without elemental bonus", () => {
    const world = questWorld();
    const p = questPlayer(world, nearChest, { state: at(STEP.chest), level: 20, element: "water" });
    turn(p, wrong(p));
    for (let i = 0; i < 20 * 60; i++) world.tick(50);
    expect(world.hasBall("a")).toBe(true);
    expect(world.snapshot().some((b) => b.name === "Crab")).toBe(false);
  });

  it("needs a free slot", () => {
    const p = questPlayer(questWorld(), nearChest, { state: at(STEP.chest), inventory: FULL_OF_FISH });
    p.act();
    expect(p.dialog()).toBeNull();
  });
});

describe("The Drowned Bell: the Smith", () => {
  const smith = mapJobNpcs(MAPS.town).find((n) => n.job === "smelting")!;
  /** A free spot next to the Smith. */
  const nearSmith = [[25, 0], [-25, 0], [0, 25], [0, -25]]
    .map(([dx, dy]) => beside(smith, dx, dy))
    .find((p) => !isBlocked(MAPS.town, Math.floor(p.x / TILE_SIZE), Math.floor(p.y / TILE_SIZE)))!;
  const PIECES: ItemType[] = ["clapperPiece", "clapperPiece", "clapperPiece"];

  it("asks for iron bars, and tells how to make them", () => {
    const p = questPlayer(questWorld(), nearSmith, { state: at(STEP.smith), inventory: holding(...PIECES, "ironBar", "drownedBell") });
    p.act();
    expect(p.dialog()!.text).toContain("You have 1.");
    expect(p.dialog()!.options).toEqual(["How do I make iron bars?", "Later."]);
    p.choose(0);
    expect(p.dialog()!.text).toContain("hold E to heat it");
  });

  it("forges the clapper for 3 pieces and 5 iron bars, and knows the seal", () => {
    const p = questPlayer(questWorld(), nearSmith, {
      state: at(STEP.smith),
      inventory: holding(...PIECES, "drownedBell", ...Array.from({ length: 6 }, () => "ironBar" as const)),
    });
    p.act();
    p.choose("Give him");
    expect(p.read()).toContain("It was for Maren");
    expect(p.inventory().filter(Boolean).sort()).toEqual(["bellClapper", "drownedBell", "ironBar"]);
    expect(p.state()!.step).toBe(STEP.stones);
  });

  it("only explains his job to players in another step", () => {
    const world = questWorld();
    const p = questPlayer(world, nearSmith, { state: at(STEP.doors) });
    p.act();
    expect(world.ownState("a")).toMatchObject({ dialog: null, events: [{ type: "speech" }] });
  });
});

describe("The Drowned Bell: nine stones", () => {
  /** Walks to a stone (from the middle of the circle) and touches it. */
  function touch(world: World, stone: number) {
    const { x, y } = STONE_PLACES[stone];
    const [dx, dy] = [tileCenter(588) - x, tileCenter(960) - y];
    const d = Math.hypot(dx, dy);
    const p = questPlayer(world, beside(STONE_PLACES[stone], (dx / d) * 35, (dy / d) * 35));
    expect(p.hint()).toBe(`Press E to touch the ${STONE_CARVINGS[stone]} stone`);
    p.act();
    return p;
  }

  it("glow in the order of the verse, and all nine wake the bell", () => {
    const world = questWorld();
    let p = questPlayer(world, MAREN_PLACE, { state: at(STEP.stones) });
    const { verse } = p.state()!;
    verse.forEach((stone, i) => {
      p = touch(world, stone);
      expect(p.view()!.glowing).toEqual(verse.slice(0, i + 1));
    });
    expect(p.read()).toContain("All nine stones glow");
    expect(p.state()!.step).toBe(STEP.truth);
  });

  it("go dark after a mistake; touching a glowing stone again is no mistake", () => {
    const world = questWorld();
    const { verse } = questPlayer(world, MAREN_PLACE, { state: at(STEP.stones) }).state()!;
    touch(world, verse[0]);
    touch(world, verse[1]);
    expect(touch(world, verse[0]).state()!.stones).toBe(2);
    const p = touch(world, verse[5]);
    expect(p.state()!.stones).toBe(0);
    expect(world.ownState("a")!.events).toContainEqual({ type: "notice", text: "The stones go dark. You have to begin again." });
  });
});

describe("The Drowned Bell: the truth", () => {
  it("Maren confesses, and sends the player to the cape", () => {
    const p = questPlayer(questWorld(), nearMaren, { state: at(STEP.truth) });
    p.act();
    expect(p.read()).toContain("I sold it");
    expect(p.state()!.step).toBe(STEP.bell);
  });
});

describe("The Drowned Bell: the choice", () => {
  const choosing = (world: World, inventory = emptyInventory()) => {
    const p = questPlayer(world, nearMaren, { state: at(STEP.choice, { hung: true }), inventory, coins: 10 });
    p.act();
    p.read();
    return p;
  };

  it("the truth gives XP in an element of choice, and the shell", () => {
    const world = questWorld();
    const p = choosing(world);
    const before = world.progress("a")!.elementXp;
    p.choose("The truth");
    expect(p.dialog()!.options).toHaveLength(7);
    expect(p.state()!.step).toBe(STEP.choice); // not before the element is chosen
    p.choose("Ice");
    const after = world.progress("a")!;
    expect(after.elementXp).toEqual({ ...before, ice: before.ice + TRUTH_XP });
    expect([after.coins, p.inventory()[0]]).toEqual([10, "driftmoorShell"]);
    expect(p.view()).toMatchObject({ done: true, ending: "truth", step: 11, steps: 10 });
    expect(parseDrownedBell(p.state())).toEqual(p.state());
  });

  it("the secret gives coins and the shell, and neither can be had twice", () => {
    const world = questWorld();
    const p = choosing(world);
    p.choose("Nothing");
    p.read();
    expect([world.progress("a")!.coins, p.view()!.ending]).toEqual([10 + SECRET_COINS, "secret"]);
    p.act();
    expect(p.dialog()!.options).toHaveLength(1);
    p.read();
    expect(world.progress("a")!.coins).toBe(10 + SECRET_COINS);
    expect(countItem(p.inventory(), "driftmoorShell")).toBe(1);
  });

  it("waits when there is no room for the shell", () => {
    const world = questWorld();
    const p = choosing(world, FULL_OF_FISH);
    p.choose("Nothing");
    expect(p.dialog()!.text).toContain("Make some room");
    expect([p.state()!.step, world.progress("a")!.coins]).toEqual([STEP.choice, 10]);
  });
});

describe("the Driftmoor Shell", () => {
  it("brings the player to the fishing village from any map, like a recall, and is not used up", () => {
    const game = new Game(() => 0.5);
    for (const mapId of ["frelyord", "town"] as const) {
      game.removePlayer("a");
      const town = questWorld();
      questPlayer(town, MAREN_PLACE, { inventory: holding("driftmoorShell") });
      game.addPlayer("a", "Alice", { progress: { ...town.progress("a")!, mapId, position: null } });
      game.useItem("a", 0);
      for (let t = 0; t < RECALL_MS + 100; t += 50) game.tick(50);
      expect(game.mapOf("a")).toBe("town");
      const me = game.worldOf("a")!.snapshot().find((b) => b.id === "a")!;
      expect({ x: me.x, y: me.y }).toEqual(VILLAGE_SQUARE);
      expect(game.possessions("a")!.inventory[0]).toBe("driftmoorShell");
    }
  });
});
