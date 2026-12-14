import { describe, it, expect } from "vitest";
import {
  BELL_PLACE,
  BESS_PLACE,
  CABIN_DOOR,
  CORVIN_PLACE,
  COVE_PLACES,
  LOCK_SYMBOLS,
  MAPS,
  MAREN_DOOR,
  NPC_TYPES,
  PIRATE_PLACES,
  RECALL_MS,
  SHELL_PLACE,
  STONE_CARVINGS,
  STONE_PLACES,
  TILE_SIZE,
  countItem,
  emptyInventory,
  isBlocked,
  mapJobNpcs,
  tileCenter,
  type Inventory,
  type ItemType,
} from "@wowrs/shared";
import { AMBUSH, AMBUSH_TYPE, JUSTICE_XP, MERCY_COINS, STEP, parseDrownedBell, startDrownedBell, type DrownedBellState } from "./drownedBell";
import { Game } from "./game";
import { beside, questPlayer, questWorld, type QuestPlayer } from "./testQuest";
import type { World } from "./world";

const nearBess = beside(BESS_PLACE, 25, 0);
const nearCorvin = beside(CORVIN_PLACE, 25, 0);
const nearMaren = beside(MAREN_DOOR, 0, 25);

/** The state of a player at a step, with everything before it done. */
function at(step: number, changes: Partial<DrownedBellState> = {}): DrownedBellState {
  return { ...startDrownedBell(() => 0.3), pieces: step > STEP.thieves ? [0, 1, 2] : [], notes: step > STEP.cove ? [0, 1, 2] : [], step, ...changes };
}

function holding(...items: (ItemType | null)[]): Inventory {
  return emptyInventory().map((_, i) => items[i] ?? null);
}
const FULL_OF_FISH: Inventory = emptyInventory().map(() => "fish");

describe("The Drowned Bell: the missing friend", () => {
  it("starts when the player says yes to Bess, and not before", () => {
    const p = questPlayer(questWorld(), nearBess);
    p.act();
    p.read();
    p.choose("Not now");
    expect([p.dialog(), p.state(), p.view()]).toEqual([null, undefined, undefined]);
    p.act();
    p.read();
    p.choose("I will find Corvin");
    expect(p.state()!.step).toBe(STEP.corvin);
    expect(p.view()).toMatchObject({ title: "The Drowned Bell", step: 2, steps: 9, stepTitle: "The Stranded Ship", finished: ["The Missing Friend"], done: false });
  });

  it("everybody can know what the bell was for: from the other pirates and the plate on the cape", () => {
    const world = questWorld();
    const p = questPlayer(world, beside(PIRATE_PLACES[0], -20, 0));
    p.act();
    expect(p.read()).toContain("keeps the Tide Warden asleep");
    questPlayer(world, beside(BELL_PLACE, 0, -30));
    expect(p.hint()).toBe("Press E to read the plate");
    p.act();
    expect(p.read()).toContain("keeps the Tide Warden and his sea monsters asleep");
  });
});

describe("The Drowned Bell: the stranded ship", () => {
  it("Corvin tells who sold the bell and what happened then", () => {
    const p = questPlayer(questWorld(), nearCorvin, { state: at(STEP.corvin) });
    p.act();
    const told = p.read();
    for (const part of ["Maren", "before she could even close her bag", "broke in three", "clapper is still on board"]) expect(told).toContain(part);
    expect(p.state()!.step).toBe(STEP.thieves);
  });

  it("without the quest he only speaks of Bess", () => {
    const p = questPlayer(questWorld(), nearCorvin);
    p.act();
    expect(p.read()).toContain("Bess");
    expect(p.state()).toBeUndefined();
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
    expect([p.state()!.pieces, countItem(p.inventory(), "bellPiece")]).toEqual([[0], 1]);
    defeat(world, "Crab");
    defeat(world, "Crow");
    expect([p.state()!.step, countItem(p.inventory(), "bellPiece")]).toEqual([STEP.cove, 3]);
    world.dropItem("a", 0);
    expect(countItem(p.inventory(), "bellPiece")).toBe(3); // it cannot be dropped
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
    expect(world.ownState("a")!.events).toContainEqual({ type: "notice", text: "The Goblin had a piece of the bell, but your inventory is full." });
    p = questPlayer(world, moor, { state: at(STEP.corvin), inventory: emptyInventory() });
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

describe("The Drowned Bell: the pirate cove", () => {
  /** In front of each hiding place, where a player can stand. */
  const fronts = [beside(COVE_PLACES[0], 0, 30), beside(COVE_PLACES[1], 10, -25), beside(COVE_PLACES[2], 0, 25)];

  it("has a note in the chest, the barrel and the crate, in any order, and the third ends the step", () => {
    const world = questWorld();
    let p = questPlayer(world, fronts[2], { state: at(STEP.cove) });
    for (const [n, i] of [2, 2, 0, 1].entries()) {
      expect(p.state()!.step).toBe(STEP.cove);
      p = questPlayer(world, fronts[i]);
      expect(p.hint()).toBe("Press E to search");
      p.act();
      p.read();
      expect(p.state()!.notes).toHaveLength([1, 1, 2, 3][n]); // searching twice counts once
    }
    expect(p.state()!.step).toBe(STEP.cabin);
    expect(p.view()!.clues).toHaveLength(3);
  });

  it("is empty in another step", () => {
    for (const front of fronts) expect(questPlayer(questWorld(), front, { state: at(STEP.thieves) }).hint()).toBeNull();
  });

  it("can be walked to: no hiding place closes off another one", () => {
    for (const { x, y } of fronts) expect(isBlocked(MAPS.town, Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE))).toBe(false);
  });
});

describe("The Drowned Bell: the locked room", () => {
  const atDoor = beside(CABIN_DOOR, 0, -26);
  const turn = (p: QuestPlayer, order: readonly number[]) => {
    p.act();
    for (const i of order) p.choose(LOCK_SYMBOLS[i]);
  };
  const wrong = (p: QuestPlayer) => [...p.state()!.lock].reverse();

  it("opens with the order of the notes: the clapper", () => {
    const p = questPlayer(questWorld(), atDoor, { state: at(STEP.cabin) });
    expect(p.hint()).toBe("Press E to turn the dials");
    turn(p, p.state()!.lock);
    p.read();
    expect(p.inventory()).toContain("bellClapper");
    expect(p.state()!.step).toBe(STEP.smith);
  });

  it("a wrong order calls sea monsters that attack; they go away when there are no players", () => {
    const world = questWorld();
    const p = questPlayer(world, atDoor, { state: at(STEP.cabin) });
    const monsters = () => world.snapshot().filter((b) => b.name === AMBUSH_TYPE);
    const health = () => world.snapshot().find((b) => b.id === "a")!.health;
    turn(p, wrong(p));
    expect(p.dialog()).toBeNull();
    expect([p.state()!.step, monsters().length]).toEqual([STEP.cabin, AMBUSH.length]);
    const before = health();
    for (let i = 0; i < 60; i++) world.tick(50);
    expect(health()).toBeLessThan(before);
    questPlayer(world, BESS_PLACE);
    world.tick(50);
    expect(monsters()).toEqual([]);
  });

  it("the ambush can be survived at an average level of 20, without elemental bonus", () => {
    const world = questWorld();
    const p = questPlayer(world, atDoor, { state: at(STEP.cabin), level: 20, element: "water" });
    turn(p, wrong(p));
    for (let i = 0; i < 20 * 60; i++) world.tick(50);
    expect(world.hasBall("a")).toBe(true);
    expect(world.snapshot().some((b) => b.name === AMBUSH_TYPE)).toBe(false);
  });

  it("needs a free slot", () => {
    const p = questPlayer(questWorld(), atDoor, { state: at(STEP.cabin), inventory: FULL_OF_FISH });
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
  const PIECES: ItemType[] = ["bellPiece", "bellPiece", "bellPiece"];

  it("asks for iron bars, and tells how to make them", () => {
    const p = questPlayer(questWorld(), nearSmith, { state: at(STEP.smith), inventory: holding(...PIECES, "ironBar", "bellClapper") });
    p.act();
    expect(p.dialog()!.text).toContain("You have 1.");
    expect(p.dialog()!.options).toEqual(["How do I make iron bars?", "Later."]);
    p.choose(0);
    expect(p.dialog()!.text).toContain("hold E to heat it");
  });

  it("makes the bell whole for 3 pieces and 5 iron bars, and finds the verse", () => {
    const p = questPlayer(questWorld(), nearSmith, {
      state: at(STEP.smith),
      inventory: holding(...PIECES, "bellClapper", ...Array.from({ length: 6 }, () => "ironBar" as const)),
    });
    p.act();
    p.choose("Give him");
    expect(p.read()).toContain("first what");
    expect(p.inventory().filter(Boolean).sort()).toEqual(["bellClapper", "drownedBell", "ironBar"]);
    expect(p.state()!.step).toBe(STEP.stones);
    expect(p.view()!.clues.at(-1)!.title).toContain("verse");
  });

  it("only explains his job to players in another step", () => {
    const world = questWorld();
    const p = questPlayer(world, nearSmith, { state: at(STEP.corvin) });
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
    let p = questPlayer(world, BESS_PLACE, { state: at(STEP.stones) });
    const { verse } = p.state()!;
    verse.forEach((stone, i) => {
      p = touch(world, stone);
      expect(p.view()!.glowing).toEqual(verse.slice(0, i + 1));
    });
    expect(p.read()).toContain("All nine stones glow");
    expect(p.state()!.step).toBe(STEP.bell);
  });

  it("go dark after a mistake; touching a glowing stone again is no mistake", () => {
    const world = questWorld();
    const { verse } = questPlayer(world, BESS_PLACE, { state: at(STEP.stones) }).state()!;
    touch(world, verse[0]);
    touch(world, verse[1]);
    expect(touch(world, verse[0]).state()!.stones).toBe(2);
    const p = touch(world, verse[5]);
    expect(p.state()!.stones).toBe(0);
    expect(world.ownState("a")!.events).toContainEqual({ type: "notice", text: "The stones go dark. You have to begin again." });
  });
});

describe("The Drowned Bell: the one who sold it", () => {
  const choosing = (world: World, inventory = emptyInventory()) => {
    const p = questPlayer(world, nearMaren, { state: at(STEP.maren, { hung: true }), inventory, coins: 10 });
    p.act();
    expect(p.read()).toContain("I knew what it was for");
    return p;
  };

  it("hides behind her door until the Tide Warden is beaten", () => {
    for (const state of [undefined, at(STEP.bell)]) {
      const p = questPlayer(questWorld(), nearMaren, { state });
      expect(p.hint()).toBe("Press E to knock");
      p.act();
      expect(p.read()).toContain("a light goes out");
    }
  });

  it("handing her over gives XP in an element of choice, and the shell", () => {
    const world = questWorld();
    const p = choosing(world);
    const before = world.progress("a")!.elementXp;
    p.choose("You will tell the town");
    expect(p.dialog()!.options).toHaveLength(7);
    expect(p.state()!.step).toBe(STEP.maren); // not before the element is chosen
    p.choose("Ice");
    const after = world.progress("a")!;
    expect(after.elementXp).toEqual({ ...before, ice: before.ice + JUSTICE_XP });
    expect([after.coins, p.inventory()[0]]).toEqual([10, "driftmoorShell"]);
    expect(p.view()).toMatchObject({ done: true, ending: "justice", step: 10, steps: 9, bellHangs: true });
    expect(parseDrownedBell(p.state())).toEqual(p.state());
  });

  it("letting her flee gives coins and the shell, and neither can be had twice", () => {
    const world = questWorld();
    const p = choosing(world);
    p.choose("and run");
    p.read();
    expect([world.progress("a")!.coins, p.view()!.ending]).toEqual([10 + MERCY_COINS, "mercy"]);
    p.act();
    expect(p.read()).toContain("The house is empty now");
    expect(world.progress("a")!.coins).toBe(10 + MERCY_COINS);
    expect(countItem(p.inventory(), "driftmoorShell")).toBe(1);
  });

  it("waits when there is no room for the shell", () => {
    const world = questWorld();
    const p = choosing(world, FULL_OF_FISH);
    p.choose("and run");
    expect(p.dialog()!.text).toContain("Make some room");
    expect([p.state()!.step, world.progress("a")!.coins]).toEqual([STEP.maren, 10]);
  });
});

describe("the Driftmoor Shell", () => {
  it("brings the player to the bell on the cape from any map, like a recall, and is not used up", () => {
    const game = new Game(() => 0.5);
    for (const mapId of ["frelyord", "town"] as const) {
      game.removePlayer("a");
      const town = questWorld();
      questPlayer(town, BESS_PLACE, { inventory: holding("driftmoorShell") });
      game.addPlayer("a", "Alice", { progress: { ...town.progress("a")!, mapId, position: null } });
      game.useItem("a", 0);
      for (let t = 0; t < RECALL_MS + 100; t += 50) game.tick(50);
      expect(game.mapOf("a")).toBe("town");
      const me = game.worldOf("a")!.snapshot().find((b) => b.id === "a")!;
      expect({ x: me.x, y: me.y }).toEqual(SHELL_PLACE);
      expect(game.possessions("a")!.inventory[0]).toBe("driftmoorShell");
    }
  });
});
