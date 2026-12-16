import { describe, it, expect } from "vitest";
import {
  BELL_PLACE,
  BESS_PLACE,
  CABIN_DOOR,
  CIRCLE_PLACE,
  RACKHAM_PLACE,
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
  TIDE_WARDEN,
  TILE_SIZE,
  countItem,
  emptyInventory,
  isBlocked,
  mapJobNpcs,
  tileCenter,
  type Inventory,
  type ItemType,
} from "@wowrs/shared";
import { lockClues, verseText } from "./bellPuzzles";
import { AMBUSH, AMBUSH_TYPE, JUSTICE_XP, MERCY_COINS } from "./drownedBell";
import { ALE_NEEDED, CLUE, STEP, parseDrownedBell, startDrownedBell, type DrownedBellState } from "./drownedBellState";
import { Game } from "./game";
import { beside, questPlayer, questWorld, type QuestPlayer } from "./testQuest";
import { ALE_STAGES } from "./thirstyPirates";
import type { World } from "./world";

const nearBess = beside(BESS_PLACE, 25, 0);
const nearRackham = beside(RACKHAM_PLACE, 25, 0);
const nearMaren = beside(MAREN_DOOR, 0, 25);

/** The state of a player at a step, with everything before it done. */
function at(step: number, changes: Partial<DrownedBellState> = {}): DrownedBellState {
  const gathered = step > STEP.wreck ? { pieces: [0, 1, 2], clues: [0, 1, 2], ale: ALE_NEEDED, clapper: true } : step === STEP.wreck ? { clues: [CLUE.rackham] } : {};
  return { ...startDrownedBell(() => 0.3), ...gathered, step, ...changes };
}
const of = (item: ItemType, count: number): ItemType[] => Array.from({ length: count }, () => item);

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
    p.choose("I will find Rackham");
    expect(p.state()!.step).toBe(STEP.rackham);
    expect(p.view()).toMatchObject({ title: "The Drowned Bell", done: false, clues: [] });
  });

  it("everybody can guess what the bell was for: from the other pirates and the plate on the cape", () => {
    const world = questWorld();
    const p = questPlayer(world, beside(PIRATE_PLACES[0], -20, 0));
    p.act();
    expect(p.read()).toContain("Everybody on this coast knows what it was for");
    questPlayer(world, beside(BELL_PLACE, 0, -30));
    expect(p.hint()).toBe("Press E to read the plate");
    p.act();
    expect(p.read()).toContain("As long as I sing, he sleeps");
  });
});

describe("The Drowned Bell: the stranded ship", () => {
  it("Rackham wants three pieces of cooked meat before he tells anything", () => {
    const world = questWorld();
    const p = questPlayer(world, nearRackham, { state: at(STEP.rackham), inventory: holding("cookedMeat", "cookedMeat", "rawMeat") });
    p.act();
    expect(p.read()).not.toContain("Maren");
    expect([p.state()!.step, p.state()!.clues, countItem(p.inventory(), "cookedMeat")]).toEqual([STEP.hungry, [], 2]);
    questPlayer(world, nearRackham, { inventory: holding(...of("cookedMeat", 4)) });
    p.act();
    p.choose("Give him the meat");
    expect(p.state()).toMatchObject({ step: STEP.wreck, clues: [CLUE.rackham] });
    expect(countItem(p.inventory(), "cookedMeat")).toBe(1);
    const told = p.read();
    for (const part of ["Maren", "I knew what it was for", "in three pieces", "goblin", "wings", "sideways", "clapper is still on board", lockClues(p.state()!.lock)[CLUE.rackham]]) expect(told).toContain(part);
    p.act();
    p.choose("again");
    expect(p.read()).toContain("in three pieces"); // he tells it as often as you like, without more meat
    expect(p.state()!.clues).toEqual([CLUE.rackham]);
  });

  it("without the quest he only speaks of Bess", () => {
    const p = questPlayer(questWorld(), nearRackham);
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

  it("each kind has one piece, with a chance of one in three; all three can be found", () => {
    let roll = 0.9;
    const world = questWorld(() => roll);
    const p = questPlayer(world, moor, { state: at(STEP.wreck) });
    defeat(world, "Goblin");
    expect(p.state()!.pieces).toEqual([]);
    roll = 0.1;
    defeat(world, "Goblin");
    defeat(world, "Goblin"); // there is no second one
    defeat(world, "Wolf");
    expect([p.state()!.pieces, countItem(p.inventory(), "bellPiece")]).toEqual([[0], 1]);
    defeat(world, "Crab");
    defeat(world, "Crow");
    expect([p.state()!.step, countItem(p.inventory(), "bellPiece")]).toEqual([STEP.wreck, 3]);
    world.dropItem("a", 0);
    expect(countItem(p.inventory(), "bellPiece")).toBe(3); // it cannot be dropped
  });

  it("only on the Driftmoor Coast, only in this step, and not with a full inventory", () => {
    const world = questWorld(() => 0.1);
    const eldergrove = { x: tileCenter(300), y: tileCenter(830) };
    let p = questPlayer(world, eldergrove, { state: at(STEP.wreck) });
    defeat(world, "Goblin", eldergrove);
    expect(p.state()!.pieces).toEqual([]);
    p = questPlayer(world, moor, { inventory: FULL_OF_FISH });
    defeat(world, "Goblin");
    expect(p.state()!.pieces).toEqual([]);
    expect(world.ownState("a")!.events).toContainEqual({ type: "notice", text: "The Goblin had a piece of the bell, but your inventory is full." });
    p = questPlayer(world, moor, { state: at(STEP.rackham), inventory: emptyInventory() });
    defeat(world, "Goblin");
    expect(p.state()!.pieces).toEqual([]);
  });

  it("everybody who fought it can find a piece, not those who only watched", () => {
    const world = questWorld(() => 0.1);
    const a = questPlayer(world, moor, { state: at(STEP.wreck) });
    const b = questPlayer(world, { x: moor.x + 30, y: moor.y }, { id: "b", state: at(STEP.wreck) });
    const c = questPlayer(world, { x: moor.x, y: moor.y + 60 }, { id: "c", state: at(STEP.wreck) });
    defeat(world, "Goblin");
    expect([a, b, c].map((p) => p.state()!.pieces)).toEqual([[0], [0], []]);
  });
});

describe("The Drowned Bell: the pirate cove", () => {
  /** In front of each hiding place, where a player can stand. */
  const fronts = [beside(COVE_PLACES[0], 0, 30), beside(COVE_PLACES[1], 10, -25), beside(COVE_PLACES[2], 0, 25)];

  it("has the clue in one of the three places, another one for other players, and only rubbish in the others", () => {
    for (const cove of [0, 1, 2]) {
      const world = questWorld();
      questPlayer(world, BESS_PLACE, { state: at(STEP.wreck, { cove }) });
      for (const i of [(cove + 1) % 3, (cove + 2) % 3, cove, cove]) {
        const p = questPlayer(world, fronts[i]);
        expect(p.hint()).toBe("Press E to search");
        p.act();
        expect(p.read().includes(lockClues(p.state()!.lock)[CLUE.cove])).toBe(i === cove);
        expect(p.state()!.clues).toEqual(i === cove ? [CLUE.rackham, CLUE.cove] : [CLUE.rackham]);
      }
    }
    expect([0, 0.5, 0.99].map((roll) => startDrownedBell(() => roll).cove)).toEqual([0, 1, 2]);
  });

  it("cannot be searched in another step", () => {
    for (const front of fronts) expect(questPlayer(questWorld(), front, { state: at(STEP.rackham) }).hint()).toBeNull();
  });

  it("can be walked to: no hiding place closes off another one", () => {
    for (const { x, y } of fronts) expect(isBlocked(MAPS.town, Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE))).toBe(false);
  });
});

describe("The Drowned Bell: the thirsty pirates", () => {
  const nearPirate = beside(PIRATE_PLACES[1], 20, 0);
  const ales = (count: number) => holding(...of("barrelOfAle", count));

  it("want ale, in as many trips as needed, and never tell how much", () => {
    const world = questWorld();
    const p = questPlayer(world, nearPirate, { state: at(STEP.wreck) });
    p.act();
    let said = p.read();
    expect(p.dialog()!.options.some((o) => o.includes("Give"))).toBe(false); // there is nothing to give
    p.choose("How much more");
    said += p.read();
    for (const count of [1, 2, 10, 14]) {
      questPlayer(world, nearPirate, { inventory: ales(count) });
      p.act();
      said += p.read();
      p.choose("Give them");
      said += p.read();
      expect(countItem(p.inventory(), "barrelOfAle")).toBe(0);
      expect(p.view()!.piratesAsleep).toBe(false);
      said += p.view()!.journal.join(" ");
    }
    expect(p.state()!.ale).toBe(27);
    expect(said).not.toMatch(/28|twenty-eight/i);
    questPlayer(world, nearPirate, { inventory: ales(3) });
    p.act();
    p.choose("Give them");
    expect(p.read()).toContain("snore");
    expect([p.state()!.ale, countItem(p.inventory(), "barrelOfAle"), p.view()!.piratesAsleep]).toEqual([ALE_NEEDED, 2, true]);
    expect(p.state()!.clues).toEqual([CLUE.rackham]); // not yet
    expect(p.hint()).toBe("Press E to search his pockets");
    p.act();
    expect(p.read()).toContain(lockClues(p.state()!.lock)[CLUE.pirates]);
    expect(p.state()!.clues).toEqual([CLUE.rackham, CLUE.pirates]);
    expect(p.hint()).toBe("Press E to talk");
    p.act();
    expect(p.read()).toContain("Zzz");
  });

  it("get drunk page by page when the player brings everything at once", () => {
    const p = questPlayer(questWorld(), nearPirate, { state: at(STEP.wreck), inventory: ales(28) });
    p.act();
    p.read();
    p.choose("Give them");
    const said = p.read();
    for (const { text } of ALE_STAGES) expect(said).toContain(text);
  });

  it("do not ask for ale before Rackham told about them, and wake up when the bell has rung", () => {
    const world = questWorld();
    const p = questPlayer(world, nearPirate, { state: at(STEP.hungry), inventory: ales(5) });
    p.act();
    expect(p.read()).toContain("cousin");
    expect(countItem(p.inventory(), "barrelOfAle")).toBe(5);
    questPlayer(world, nearPirate, { state: at(STEP.bell, { hung: true }) });
    expect(p.view()!.piratesAsleep).toBe(true);
    questPlayer(world, nearPirate, { state: at(STEP.maren, { hung: true }) });
    expect(p.view()!.piratesAsleep).toBe(false);
    p.act();
    expect(p.read()).toContain("Not so loud");
  });
});

describe("The Drowned Bell: the locked room", () => {
  const atDoor = beside(CABIN_DOOR, 0, -26);
  const ready = () => at(STEP.wreck, { clues: [0, 1, 2] });
  const turn = (p: QuestPlayer, order: readonly number[]) => {
    p.act();
    for (const i of order) p.choose(LOCK_SYMBOLS[i]);
  };
  const wrong = (p: QuestPlayer) => [...p.state()!.lock].reverse();

  it("opens with the order of the clues: the clapper", () => {
    const p = questPlayer(questWorld(), atDoor, { state: ready() });
    expect(p.hint()).toBe("Press E to look at the lock");
    turn(p, p.state()!.lock);
    p.read();
    expect(p.inventory()).toContain("bellClapper");
    expect(p.state()).toMatchObject({ step: STEP.wreck, clapper: true });
    expect([p.hint(), p.view()!.clues]).toEqual([null, []]); // it is open, and the clues are of no use any more
  });

  it("does not let a player guess without all three clues", () => {
    for (const clues of [[0], [0, 1], [0, 2], [1, 2]]) {
      const p = questPlayer(questWorld(), atDoor, { state: at(STEP.wreck, { clues }) });
      p.act();
      expect(p.dialog()!.options).toEqual(["Step back"]);
    }
  });

  it("a wrong order calls sea monsters that attack; they go away when there are no players", () => {
    const world = questWorld();
    const p = questPlayer(world, atDoor, { state: ready() });
    const monsters = () => world.snapshot().filter((b) => b.name === AMBUSH_TYPE);
    const health = () => world.snapshot().find((b) => b.id === "a")!.health;
    turn(p, wrong(p));
    expect(p.dialog()).toBeNull();
    expect([p.state()!.step, monsters().length]).toEqual([STEP.wreck, AMBUSH.length]);
    const before = health();
    for (let i = 0; i < 60; i++) world.tick(50);
    expect(health()).toBeLessThan(before);
    questPlayer(world, BESS_PLACE);
    world.tick(50);
    expect(monsters()).toEqual([]);
  });

  it("the ambush can be survived at an average level of 20, without elemental bonus", () => {
    const world = questWorld();
    const p = questPlayer(world, atDoor, { state: ready(), level: 20, element: "water" });
    turn(p, wrong(p));
    for (let i = 0; i < 20 * 60; i++) world.tick(50);
    expect(world.hasBall("a")).toBe(true);
    expect(world.snapshot().some((b) => b.name === AMBUSH_TYPE)).toBe(false);
  });

  it("needs a free slot", () => {
    const p = questPlayer(questWorld(), atDoor, { state: ready(), inventory: FULL_OF_FISH });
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
  const PIECES = of("bellPiece", 3);
  const wreck = (changes: Partial<DrownedBellState> = {}) => at(STEP.wreck, { pieces: [0, 1, 2], ...changes });

  it("tells what is missing: a piece, the clapper, the iron bars, and how to make those", () => {
    const world = questWorld();
    for (const [inventory, text] of [
      [holding("bellPiece", "bellClapper", ...of("ironBar", 5)), "pieces are missing"],
      [holding(...PIECES, ...of("ironBar", 5)), "where is its clapper"],
      [holding(...PIECES, "bellClapper", "ironBar"), "You have 1."],
    ] as const) {
      const p = questPlayer(world, nearSmith, { state: wreck(), inventory: [...inventory] });
      p.act();
      expect(p.dialog()!.text).toContain(text);
      expect(p.dialog()!.options).toEqual(["How do I make iron bars?", "Later."]);
      p.choose(0);
      expect(p.dialog()!.text).toContain("hold E to heat it");
      p.read();
    }
  });

  it("makes the bell whole with the clapper inside, for 3 pieces and 5 iron bars, and says nothing about a rhyme", () => {
    const p = questPlayer(questWorld(), nearSmith, { state: wreck({ clapper: true }), inventory: holding(...PIECES, "bellClapper", ...of("ironBar", 6)) });
    p.act();
    p.choose("Give him");
    expect(p.read()).not.toContain("stones");
    expect(p.inventory().filter(Boolean).sort()).toEqual(["drownedBell", "ironBar"]);
    expect(p.state()!.step).toBe(STEP.silent);
    expect(p.view()!.clues).toEqual([]);
  });

  it("only explains his job to players without a piece of the bell", () => {
    const world = questWorld();
    const p = questPlayer(world, nearSmith, { state: at(STEP.wreck) });
    p.act();
    expect(world.ownState("a")).toMatchObject({ dialog: null, events: [{ type: "speech" }] });
  });
});

describe("The Drowned Bell: the bell without magic", () => {
  const atFrame = beside(BELL_PLACE, 0, -30);

  it("can be hung and rung, but goes clonk: no Tide Warden; then it can be taken down", () => {
    const world = questWorld();
    const p = questPlayer(world, atFrame, { state: at(STEP.silent), inventory: holding("drownedBell") });
    expect(p.hint()).toBe("Press E to hang the bell");
    p.act();
    expect([p.hint(), p.view()!.bellHangs, countItem(p.inventory(), "drownedBell")]).toEqual(["Press E to ring the bell", true, 0]);
    p.act();
    expect(p.dialog()!.text).toContain("Clonk");
    expect(world.snapshot().some((b) => b.name === TIDE_WARDEN)).toBe(false);
    expect(p.state()!.step).toBe(STEP.wizard);
    p.choose("Leave it");
    expect([p.hint(), p.view()!.bellHangs]).toEqual(["Press E to take the bell down", true]);
    questPlayer(world, atFrame, { inventory: FULL_OF_FISH });
    p.act();
    expect(p.view()!.bellHangs).toBe(true); // there is no room for it
    questPlayer(world, atFrame, { inventory: emptyInventory() });
    p.act();
    expect([p.hint(), p.view()!.bellHangs, p.inventory()[0]]).toEqual(["Press E to read the plate", false, "drownedBell"]);
  });

  it("the Wizard tells where and how it gets its magic back, only after it went clonk; his shop stays open", () => {
    const wizard = MAPS.town.markers.find((m) => m.type === "wizardSpawn")!;
    const nearWizard = { x: tileCenter(wizard.tileX) + 25, y: tileCenter(wizard.tileY) };
    const world = questWorld();
    const p = questPlayer(world, nearWizard, { state: at(STEP.silent) });
    p.act();
    expect(world.ownState("a")).toMatchObject({ dialog: null, events: [{ type: "shop" }] });
    questPlayer(world, nearWizard, { state: at(STEP.wizard) });
    p.act();
    p.choose("shop");
    expect(world.ownState("a")).toMatchObject({ dialog: null, events: [{ type: "shop" }] });
    expect(p.state()!.step).toBe(STEP.wizard);
    p.act();
    p.choose("clonk");
    const told = p.read();
    for (const part of ["nine stones", "in the middle of the circle", verseText(p.state()!.verse)]) expect(told).toContain(part);
    expect(p.state()!.step).toBe(STEP.stones);
    expect(p.view()!.clues).toEqual([{ title: "The Wizard's rhyme", text: verseText(p.state()!.verse) }]);
    expect(p.hint()).not.toBe("Press E to talk"); // only his shop again
  });
});

describe("The Drowned Bell: nine stones", () => {
  /** Walks to a stone (from the middle of the circle) and touches it. */
  function touch(world: World, stone: number) {
    const { x, y } = STONE_PLACES[stone];
    const [dx, dy] = [CIRCLE_PLACE.x - x, CIRCLE_PLACE.y - y];
    const d = Math.hypot(dx, dy);
    const p = questPlayer(world, beside(STONE_PLACES[stone], (dx / d) * 35, (dy / d) * 35));
    expect(p.hint()).toBe(`Press E to touch the ${STONE_CARVINGS[stone]} stone`);
    p.act();
    return p;
  }
  const inMiddle = beside(CIRCLE_PLACE, 15, 0);

  it("do nothing until the bell stands in the middle of the circle", () => {
    const world = questWorld();
    const { verse } = questPlayer(world, BESS_PLACE, { state: at(STEP.stones), inventory: holding("drownedBell") }).state()!;
    const p = touch(world, verse[0]);
    expect(p.read()).toContain("Nothing happens");
    expect(p.state()!.stones).toBe(0);
    questPlayer(world, inMiddle);
    expect(p.hint()).toBe("Press E to put the bell down");
    p.act();
    expect([p.view()!.bellInCircle, countItem(p.inventory(), "drownedBell"), p.hint()]).toEqual([true, 0, null]);
    expect(touch(world, verse[0]).view()!.glowing).toEqual([verse[0]]);
  });

  it("the bell cannot be put down by a player that left it on the cape", () => {
    expect(questPlayer(questWorld(), inMiddle, { state: at(STEP.stones, { hung: true }) }).hint()).toBeNull();
  });

  it("glow in the order of the rhyme, and all nine wake the bell, that can be picked up and hung again", () => {
    const world = questWorld();
    let p = questPlayer(world, BESS_PLACE, { state: at(STEP.stones, { placed: true }) });
    const { verse } = p.state()!;
    verse.forEach((stone, i) => {
      p = touch(world, stone);
      expect(p.view()!.glowing).toEqual(verse.slice(0, i + 1));
    });
    expect(p.read()).toContain("All nine stones glow");
    questPlayer(world, inMiddle, { inventory: FULL_OF_FISH });
    p.act();
    expect([p.state()!.step, p.view()!.bellInCircle]).toEqual([STEP.stones, true]); // no room
    questPlayer(world, inMiddle, { inventory: emptyInventory() });
    expect(p.hint()).toBe("Press E to pick up the bell");
    p.act();
    expect([p.state()!.step, p.view()!.bellInCircle, p.inventory()[0]]).toEqual([STEP.bell, false, "drownedBell"]);
    questPlayer(world, beside(BELL_PLACE, 0, -30));
    p.act();
    p.act();
    expect(world.snapshot().some((b) => b.name === TIDE_WARDEN)).toBe(true);
  });

  it("go dark after a mistake, the bell stays; touching a glowing stone again is no mistake", () => {
    const world = questWorld();
    const { verse } = questPlayer(world, BESS_PLACE, { state: at(STEP.stones, { placed: true }) }).state()!;
    touch(world, verse[0]);
    touch(world, verse[1]);
    expect(touch(world, verse[0]).state()!.stones).toBe(2);
    const p = touch(world, verse[5]);
    expect(p.state()).toMatchObject({ stones: 0, placed: true });
    expect(world.ownState("a")!.events).toContainEqual({ type: "notice", text: "The stones go dark. Begin again." });
  });
});

describe("The Drowned Bell: the quest log", () => {
  it("has a summary at every step, that can be saved and read again", () => {
    const logs = Object.values(STEP).slice(1).map((step) => {
      const state = at(step, step === STEP.done ? { ending: "mercy" } : {});
      expect(parseDrownedBell(JSON.parse(JSON.stringify(state)))).toEqual(state);
      return questPlayer(questWorld(), BESS_PLACE, { state }).view()!.journal.join(" ");
    });
    expect(logs.every((l) => l.length > 0)).toBe(true);
    expect(new Set(logs).size).toBe(logs.length);
  });

  it("keeps what was found, and does not name who can help next", () => {
    const journal = (changes: Partial<DrownedBellState>) => questPlayer(questWorld(), BESS_PLACE, { state: at(STEP.wreck, changes) }).view()!.journal.join(" ");
    expect(journal({ pieces: [2] })).toContain("back from the Crows");
    expect(journal({ ale: 9 })).toContain("9 barrels");
    expect(journal({ pieces: [0, 1, 2], clues: [0, 1, 2], clapper: true })).not.toMatch(/Smith/);
    expect(questPlayer(questWorld(), BESS_PLACE, { state: at(STEP.wizard) }).view()!.journal.join(" ")).not.toMatch(/Wizard|stones/);
  });
});

describe("The Drowned Bell: the one who sold it", () => {
  const choosing = (world: World, inventory = emptyInventory()) => {
    const p = questPlayer(world, nearMaren, { state: at(STEP.maren, { hung: true }), inventory, coins: 10 });
    p.act();
    expect(p.read()).toContain("Of course I knew what it was for");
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
    expect(p.view()).toMatchObject({ done: true, ending: "justice", bellHangs: true });
    expect(parseDrownedBell(p.state())).toEqual(p.state());
  });

  it("letting her flee gives coins and the shell, and neither can be had twice", () => {
    const world = questWorld();
    const p = choosing(world);
    p.choose("and run");
    p.read();
    expect([world.progress("a")!.coins, p.view()!.ending]).toEqual([10 + MERCY_COINS, "mercy"]);
    p.act();
    expect(p.read()).toContain("This time it is true");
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
