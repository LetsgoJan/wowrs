import { describe, it, expect } from "vitest";
import {
  ALDOUS,
  ALDOUS_CAPE_SPOT,
  ALDOUS_DOOR,
  BODY_PLACE,
  CART_PLACE,
  HIGH_LAMP,
  HOLD_PLACE,
  JOREN,
  LOW_LAMP,
  MAPS,
  MAUD,
  RECALL_MS,
  SHELL_PLACE,
  TILE_SIZE,
  TURNED_LAMP,
  VILLAGERS,
  VILLAGE_PLACE,
  VILLAGE_SPOTS,
  WRECK_SPOTS,
  emptyInventory,
  isBlocked,
  type Inventory,
  type ItemType,
} from "@wowrs/shared";
import { DEATH_XP, TREASURE_COINS } from "./fortyPaces";
import { PERSON_SPOTS } from "./fortyPacesPeople";
import { STEP, parseFortyPaces, startFortyPaces, type FortyPacesState } from "./fortyPacesState";
import { THIRTEENTH_LETTER, TWELFTH_LETTER } from "./fortyPacesTexts";
import { Game } from "./game";
import { beside, questPlayer, questWorld, type QuestPlayer } from "./testQuest";
import type { World } from "./world";

/** The state of a player at a step, with everything before it done. */
function at(step: number, changes: Partial<FortyPacesState> = {}): FortyPacesState {
  return { ...startFortyPaces(), step, attacked: step > STEP.haul, ...changes };
}
function holding(...items: (ItemType | null)[]): Inventory {
  return emptyInventory().map((_, i) => items[i] ?? null);
}
const FULL_OF_FISH: Inventory = emptyInventory().map(() => "fish");

const nearAldous = beside(ALDOUS_CAPE_SPOT, -25, 0);
const nearMaud = beside(VILLAGE_SPOTS[MAUD], 25, 0);
const nearJoren = beside(VILLAGE_SPOTS[JOREN], -25, 0);
const atHold = beside(HOLD_PLACE, 0, -30);

/** The names a player sees near a place, sorted. */
function seen(world: World, place: { x: number; y: number }, id = "a"): string[] {
  const hidden = world.hiddenFrom(id);
  return world
    .snapshot()
    .filter((b) => b.isNpc && !hidden.has(b.id) && Math.hypot(b.x - place.x, b.y - place.y) < 500)
    .map((b) => b.name)
    .sort();
}
const journal = (p: QuestPlayer) => p.view()!.journal.join(" ");

describe("Forty Paces: the night of the storm", () => {
  it("nobody in the village knows anything, and only a promise to Aldous begins the quest", () => {
    const world = questWorld();
    const p = questPlayer(world, nearMaud);
    for (const name of [MAUD, JOREN, ...VILLAGERS]) {
      questPlayer(world, beside(VILLAGE_SPOTS[name], 21, 0));
      p.act();
      expect(p.dialog()!.speaker).toBe(name);
      expect(p.read()).not.toMatch(/Linne|daughter|forty/i);
    }
    expect(p.state()).toBeUndefined();
    questPlayer(world, nearAldous);
    p.act();
    p.read();
    p.choose("Not tonight");
    expect([p.state(), p.view()]).toEqual([undefined, undefined]);
    p.act();
    p.read();
    p.choose("I will look");
    expect(p.state()).toEqual(startFortyPaces());
    expect(p.view()).toMatchObject({ title: "Forty Paces", done: false, bodyOnBeach: true, lampsTurned: false });
  });

  it("the ship is empty, and on the beach lies a woman with a letter", () => {
    const world = questWorld();
    const p = questPlayer(world, atHold, { state: at(STEP.search) });
    p.act();
    expect(p.read()).toContain("clean sheets");
    expect(p.state()!.step).toBe(STEP.search);
    questPlayer(world, beside(BODY_PLACE, 20, 0));
    p.act();
    const found = p.read();
    expect(found).toContain("Thirteen");
    expect(found).toContain(THIRTEENTH_LETTER);
    expect([p.state()!.step, p.inventory()[0]]).toEqual([STEP.letter, "gullLetter"]);
    p.act();
    expect(p.read()).toContain("closed her coat"); // one is enough
    expect(p.inventory().filter(Boolean)).toHaveLength(1);
    expect(p.view()!.clues.map((c) => c.text)).toEqual([THIRTEENTH_LETTER]);
    expect(journal(p)).not.toMatch(/Linne|daughter/); // nobody said who she is
  });

  it("the letter needs a free slot, and stays in her coat until then", () => {
    const world = questWorld();
    const p = questPlayer(world, beside(BODY_PLACE, 20, 0), { state: at(STEP.search), inventory: FULL_OF_FISH });
    p.act();
    p.read();
    expect([p.state()!.step, p.inventory()]).toEqual([STEP.search, FULL_OF_FISH]);
    questPlayer(world, beside(BODY_PLACE, 20, 0), { inventory: emptyInventory() });
    p.act();
    p.read();
    expect([p.state()!.step, p.inventory()[0]]).toEqual([STEP.letter, "gullLetter"]);
  });

  it("who has no letter, though the quest is at that step, can take it again", () => {
    const world = questWorld();
    const p = questPlayer(world, nearAldous, { state: at(STEP.letter) });
    p.act();
    expect(p.read()).toContain("look on the beach");
    expect(p.state()!.step).toBe(STEP.letter);
    questPlayer(world, beside(BODY_PLACE, 20, 0));
    p.act();
    p.read();
    expect(p.inventory()[0]).toBe("gullLetter");
  });

  it("without the quest there is nothing to find there", () => {
    const p = questPlayer(questWorld(), beside(BODY_PLACE, 20, 0));
    expect(p.hint()).toBeNull();
  });

  it("Maud wants the letter; Aldous counts the gulls, and goes to the village when nobody looks", () => {
    const world = questWorld();
    const p = questPlayer(world, nearMaud, { state: at(STEP.letter), inventory: holding("fish", "gullLetter") });
    p.act();
    expect(p.read()).toContain("Give it to me");
    expect(seen(world, VILLAGE_PLACE)).not.toContain(ALDOUS);
    questPlayer(world, nearAldous);
    p.act();
    expect(p.read()).toContain("eleven at home");
    expect([p.state()!.step, p.inventory()]).toEqual([STEP.maud, holding("fish")]); // he keeps the letter
    expect(p.view()!.bodyOnBeach).toBe(false);
    expect(seen(world, ALDOUS_CAPE_SPOT)).toContain(ALDOUS); // still there, while the player is near
    questPlayer(world, nearMaud);
    expect(seen(world, VILLAGE_PLACE)).toContain(ALDOUS);
    expect(seen(world, ALDOUS_CAPE_SPOT)).not.toContain(ALDOUS);
  });
});

describe("Forty Paces: the misunderstanding", () => {
  it("Maud says that everybody knew, and Joren answers another question than Aldous asks", () => {
    const world = questWorld();
    const p = questPlayer(world, nearMaud, { state: at(STEP.maud) });
    p.act();
    const maud = p.read();
    for (const part of ["I burned it", "stove", "Everybody."]) expect(maud).toContain(part);
    expect(p.state()!.step).toBe(STEP.joren);
    questPlayer(world, nearJoren);
    p.act();
    expect(p.read()).toContain("it could happen one day");
    expect(p.state()!.step).toBe(STEP.asked);
    p.choose("Not now");
    p.act();
    p.choose("I will come");
    p.read();
    expect(p.state()!.step).toBe(STEP.wreck);
    expect(journal(p)).not.toMatch(/misunderst|lied|did not know/i);
  });

  it("a talk that is broken off can be done again", () => {
    const world = questWorld();
    const p = questPlayer(world, nearMaud, { state: at(STEP.maud) });
    p.act();
    p.choose(0);
    world.answer("a", null);
    expect(p.state()!.step).toBe(STEP.maud);
    p.act();
    p.read();
    expect(p.state()!.step).toBe(STEP.joren);
  });
});

describe("Forty Paces: the plunder", () => {
  it("when the player comes back to the village only an angry Aldous is there", () => {
    const world = questWorld();
    const p = questPlayer(world, nearJoren, { state: at(STEP.wreck) });
    world.tick(50);
    expect(p.state()!.left).toBe(false);
    questPlayer(world, atHold);
    world.tick(50);
    questPlayer(world, beside(VILLAGE_SPOTS[ALDOUS], 22, 0));
    expect(seen(world, VILLAGE_PLACE)).toEqual([ALDOUS]);
    p.act();
    expect(p.read()).toContain("They took every cart");
  });

  it("on the way home with the crate nobody is outside", () => {
    const world = questWorld();
    questPlayer(world, beside(VILLAGE_PLACE, -300, 0), { state: at(STEP.haul, { left: true }) });
    expect(seen(world, VILLAGE_PLACE)).toEqual([]);
  });

  it("the village goes to the wreck, without Aldous, and never before the eyes of the player", () => {
    const world = questWorld();
    questPlayer(world, nearJoren, { state: at(STEP.wreck) });
    expect(seen(world, VILLAGE_PLACE)).toHaveLength(11);
    questPlayer(world, atHold);
    expect(seen(world, HOLD_PLACE)).toEqual(Object.keys(WRECK_SPOTS).sort());
    expect(seen(world, VILLAGE_PLACE)).toEqual([ALDOUS]);
  });

  it("the crate needs a free slot, and when the player has it the lights have moved", () => {
    const world = questWorld();
    const p = questPlayer(world, atHold, { state: at(STEP.wreck), inventory: FULL_OF_FISH });
    p.act();
    p.choose("Take a crate");
    expect(p.state()!.step).toBe(STEP.wreck);
    questPlayer(world, atHold, { inventory: emptyInventory() });
    p.act();
    p.choose("Take a crate");
    expect([p.state()!.step, p.inventory()[0], p.view()!.lampsTurned]).toEqual([STEP.haul, "salvage", true]);
    expect(p.hint()).toBeNull(); // one is enough
    expect(seen(world, HOLD_PLACE)).toHaveLength(10); // nobody vanishes while the player looks
    questPlayer(world, beside(LOW_LAMP, 20, 0));
    p.act();
    expect(p.read()).toContain("you look at the village");
    expect(seen(world, ALDOUS_CAPE_SPOT)).toEqual([]);
  });

  it("there are small things to notice: in the cart, at the lamps, at the door of Aldous and from Tobias", () => {
    const world = questWorld();
    const p = questPlayer(world, beside(CART_PLACE, 0, -20), { state: at(STEP.wreck) });
    const look = (place: { x: number; y: number }, state?: FortyPacesState) => {
      questPlayer(world, place, { state });
      p.act();
      return p.read();
    };
    expect(look(beside(CART_PLACE, 0, -20))).toContain("MARIGOLD");
    expect(look(beside(WRECK_SPOTS.Tobias, -22, 0))).toContain("Forty paces");
    expect(look(beside(LOW_LAMP, 20, 0))).toContain("two worn spots");
    expect(look(beside(ALDOUS_DOOR, 20, 0), at(STEP.asked))).toContain("None comes out");
    expect(look(beside(ALDOUS_DOOR, 20, 0), at(STEP.haul))).toContain("towards the cape");
  });
});

describe("Forty Paces: what every player sees", () => {
  it("is its own: for somebody else Aldous is still on the cape and the village at home", () => {
    const world = questWorld();
    questPlayer(world, nearMaud, { state: at(STEP.done, { ending: "treasure" }) });
    questPlayer(world, beside(VILLAGE_SPOTS.Edda, 30, 0), { id: "b" });
    expect(seen(world, VILLAGE_PLACE, "a")).toEqual([]);
    expect(seen(world, VILLAGE_PLACE, "b")).toHaveLength(10);
    expect(seen(world, ALDOUS_CAPE_SPOT, "b")).toEqual([ALDOUS]);
  });
});

describe("Forty Paces: Maud", () => {
  const confessing = (world: World, inventory = emptyInventory()) => {
    const p = questPlayer(world, nearMaud, { state: at(STEP.confession), inventory, coins: 10 });
    expect(seen(world, VILLAGE_PLACE)).toEqual([MAUD]);
    p.act();
    const told = p.read();
    for (const part of ["Forty paces", "no post", "They did not know", "turn the lamps", TWELFTH_LETTER]) expect(told).toContain(part);
    expect(p.state()!.twelfth).toBe(true);
    expect(p.inventory()).toContain("twelfthLetter");
    expect(p.dialog()!.options).toHaveLength(3);
    return p;
  };

  it("her treasure gives coins and the shell, once", () => {
    const world = questWorld();
    const p = confessing(world);
    p.choose("I have to think");
    p.act();
    p.choose("Take the chest");
    p.read();
    expect([world.progress("a")!.coins, p.view()!.ending, p.view()!.done, p.inventory()]).toEqual([10 + TREASURE_COINS, "treasure", true, holding("twelfthLetter", "driftmoorShell")]);
    expect(p.hint()).toBeNull(); // she is gone
    expect(parseFortyPaces(p.state())).toEqual(p.state());
  });

  it("killing her gives XP in an element of choice and the shell, but no coins", () => {
    const world = questWorld();
    const p = confessing(world);
    const before = world.progress("a")!.elementXp;
    p.choose("Kill her");
    expect(p.dialog()!.options).toHaveLength(7);
    expect(p.state()!.step).toBe(STEP.confession); // not before the element is chosen
    p.choose("Ice");
    const after = world.progress("a")!;
    expect(after.elementXp).toEqual({ ...before, ice: before.ice + DEATH_XP });
    expect([after.coins, p.inventory()[1], p.view()!.ending]).toEqual([10, "driftmoorShell", "death"]);
  });

  it("makes no offer until there is room for the twelfth letter, and does not tell everything again", () => {
    const world = questWorld();
    const p = questPlayer(world, nearMaud, { state: at(STEP.confession), inventory: FULL_OF_FISH });
    p.act();
    expect(p.read()).toContain("Make some room");
    expect([p.dialog(), p.inventory()]).toEqual([null, FULL_OF_FISH]);
    questPlayer(world, nearMaud, { inventory: emptyInventory() });
    p.act();
    const told = p.read();
    expect(told).toContain(TWELFTH_LETTER);
    expect(told).not.toContain("I lay under the table");
    expect([p.inventory()[0], p.dialog()!.options.length]).toEqual(["twelfthLetter", 3]);
  });

  it("waits when there is no room for the shell, and gives no second one", () => {
    const world = questWorld();
    const p = confessing(world, FULL_OF_FISH.map((item, i) => (i === 0 ? null : item)));
    p.choose("Take the chest");
    expect(p.dialog()!.text).toContain("Make some room");
    expect([p.state()!.step, world.progress("a")!.coins]).toEqual([STEP.confession, 10]);
    p.read();
    questPlayer(world, nearMaud, { inventory: emptyInventory().map((_, i) => (i === 3 ? "driftmoorShell" : i === 0 ? "twelfthLetter" : "fish")) });
    p.act();
    p.choose("Take the chest");
    expect(p.state()!.step).toBe(STEP.done);
    expect(p.inventory().filter((i) => i === "driftmoorShell")).toHaveLength(1);
  });
});

describe("Forty Paces: the lamps afterwards", () => {
  it("the letters lie there with an open place, and the low lamp can be put back", () => {
    const world = questWorld();
    const p = questPlayer(world, beside(LOW_LAMP, 20, 0), { state: at(STEP.confession) });
    expect(p.view()!.lettersAtLamps).toBe(12);
    p.act();
    expect(p.read()).toContain("open place");
    questPlayer(world, beside(LOW_LAMP, 20, 0), { state: at(STEP.done, { ending: "death", twelfth: true }), inventory: holding("fish", "twelfthLetter") });
    p.act();
    p.choose("Lay the twelfth letter");
    expect([p.state()!.laid, p.view()!.lettersAtLamps, p.inventory()]).toEqual([true, 13, holding("fish")]);
    questPlayer(world, beside(TURNED_LAMP, 20, 0));
    p.act();
    p.choose("Carry it back");
    expect([p.state()!.lampBack, p.view()!.lampsTurned, p.hint()]).toEqual([true, false, null]);
  });
});

describe("Forty Paces: the twelfth letter at the lamps", () => {
  it("can be laid there without the item only by who finished the quest, from before it was an item", () => {
    const world = questWorld();
    const p = questPlayer(world, beside(LOW_LAMP, 20, 0), { state: at(STEP.confession, { twelfth: true }) });
    p.act();
    expect(p.dialog()!.options).toHaveLength(1);
    p.read();
    questPlayer(world, beside(LOW_LAMP, 20, 0), { state: at(STEP.done, { ending: "treasure", twelfth: true }) });
    p.act();
    p.choose("Lay the twelfth letter");
    expect(p.state()!.laid).toBe(true);
  });
});

describe("the quest log of Forty Paces", () => {
  it("grows with every step, only with what the player saw or heard", () => {
    const logs = Object.values(STEP).map((step) => journal(questPlayer(questWorld(), nearMaud, { state: at(step, step === STEP.done ? { ending: "treasure" } : {}) })));
    expect(new Set(logs).size).toBe(logs.length);
    for (const log of logs) expect(log).not.toMatch(/Linne|channel|insure/);
  });
});

describe("the state of Forty Paces", () => {
  it("is left out when it is not right", () => {
    const good = startFortyPaces();
    expect(parseFortyPaces(JSON.parse(JSON.stringify(good)))).toEqual(good);
    for (const bad of [null, 5, {}, { ...good, step: 99 }, { ...good, step: 0 }, { ...good, step: "1" }, { ...good, version: 2 }, { ...good, ending: "death" }, { ...good, step: STEP.done }]) {
      expect(parseFortyPaces(bad)).toBeUndefined();
    }
  });
});

describe("the places of Forty Paces", () => {
  const free = (x: number, y: number) => !isBlocked(MAPS.town, Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE));

  it("have room for the people, and for a player next to them", () => {
    for (const { name, spot, place } of PERSON_SPOTS) {
      for (const [dx, dy] of [[0, 0], [10, 0], [-10, 0], [0, 10], [0, -10]]) expect([name, spot, free(place.x + dx, place.y + dy)]).toEqual([name, spot, true]);
    }
    for (const place of [ALDOUS_DOOR, HOLD_PLACE, BODY_PLACE, CART_PLACE, LOW_LAMP, TURNED_LAMP, HIGH_LAMP]) {
      expect([[0, 1], [0, -1], [1, 0], [-1, 0]].some(([dx, dy]) => free(place.x + dx * (place.radius + 15), place.y + dy * (place.radius + 15)))).toBe(true);
    }
  });
});

describe("the Driftmoor Shell", () => {
  it("brings the player to the lamps on the cape from any map, like a recall, and is not used up", () => {
    const game = new Game(() => 0.5);
    for (const mapId of ["frelyord", "town"] as const) {
      game.removePlayer("a");
      const town = questWorld();
      questPlayer(town, nearMaud, { inventory: holding("driftmoorShell") });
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
