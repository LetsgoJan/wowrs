import { describe, it, expect } from "vitest";
import {
  ALDOUS,
  ALDOUS_CAPE_SPOT,
  ALDOUS_DOOR,
  ALDOUS_WALK,
  PLUNDER_WALKS,
  terrainAtPoint,
  HOMECOMING_SPOTS,
  BALL_RADIUS,
  gearObstacles,
  BODY_PLACE,
  BOSS_BOARD_PLACES,
  bossBoardHint,
  CART_PLACE,
  HIGH_LAMP,
  HOMECOMING_WALKS,
  HOLD_PLACE,
  JOREN,
  LOW_LAMP,
  MAPS,
  MAUD,
  MAUD_DOOR,
  MOVE_SPEED,
  RECALL_MS,
  SHELL_PLACE,
  TILE_SIZE,
  VILLAGERS,
  VILLAGE_PLACE,
  VILLAGE_SPOTS,
  WESTERN_LIGHTS,
  WRECK_SPOTS,
  emptyInventory,
  isBlocked,
  pointAlong,
  polylineLength,
  type Inventory,
  type ItemType,
} from "@prymoris/shared";
import { DEATH_XP, TREASURE_COINS } from "./fortyPaces";
import { PERSON_SPOTS } from "./fortyPacesPeople";
import { STEP, parseFortyPaces, startFortyPaces, type FortyPacesState } from "./fortyPacesState";
import { THIRTEENTH_LETTER, TWELFTH_LETTER } from "./fortyPacesTexts";
import { INSIDE_MS } from "./fortyPacesWalks";
import { Game } from "./game";
import { beside, questPlayer, questWorld, type QuestPlayer } from "./testQuest";
import type { World } from "./world";

/** The state of a player at a step, with everything before it done. */
function at(step: number, changes: Partial<FortyPacesState> = {}): FortyPacesState {
  return { ...startFortyPaces(), step, linne: step >= STEP.maud ? "home" : "beach", attacked: step > STEP.haul, ...changes };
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
    p.choose("I'll look");
    expect(p.state()).toEqual(startFortyPaces());
    expect(p.view()).toMatchObject({ title: "Forty Paces", done: false, bodyOnBeach: true });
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
    expect(found).toContain("little gulls");
    expect(found).not.toMatch(/thirteen/i); // the player can count them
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

  it("Maud wants the letter; Aldous counts the gulls, and keeps it", () => {
    const world = questWorld();
    const p = questPlayer(world, nearMaud, { state: at(STEP.letter), inventory: holding("fish", "gullLetter") });
    p.act();
    expect(p.read()).toContain("Give it to me");
    expect(seen(world, VILLAGE_PLACE)).not.toContain(ALDOUS);
    questPlayer(world, nearAldous);
    p.act();
    expect(p.read()).toContain("eleven at home");
    expect([p.state()!.step, p.inventory()]).toEqual([STEP.maud, holding("fish")]); // he keeps the letter
    expect(seen(world, ALDOUS_CAPE_SPOT)).toContain(ALDOUS);
  });
});

describe("Forty Paces: Aldous walks", () => {
  const aldous = (world: World, id = "a") => {
    const hidden = world.hiddenFrom(id);
    return world.snapshot().filter((b) => b.name === ALDOUS && !hidden.has(b.id));
  };
  const letterGiven = (world: World) => {
    const p = questPlayer(world, nearAldous, { state: at(STEP.letter), inventory: holding("gullLetter") });
    p.act();
    for (let i = 0; i < 6; i++) p.choose(0);
    return p;
  };

  it("when the talk is over he fetches Linne, carries her home, and goes to Maud, as fast as a player", () => {
    const world = questWorld();
    const p = letterGiven(world);
    world.tick(50);
    expect([p.state()!.step, aldous(world)[0].x]).toEqual([STEP.maud, ALDOUS_CAPE_SPOT.x]); // he waits for the end of the talk
    p.choose("Go with him");
    const seenAt: string[] = [];
    let inside = 0;
    let [last, ms] = [aldous(world)[0], 0];
    for (; ms < 60_000 && (ms < 1000 || !seen(world, VILLAGE_PLACE).includes(ALDOUS) || last.x !== VILLAGE_SPOTS[ALDOUS].x); ms += 50) {
      world.tick(50);
      const [now, ...more] = aldous(world);
      expect(more).toEqual([]);
      if (!now) {
        inside += 50;
        continue;
      }
      expect(Math.hypot(now.x - last.x, now.y - last.y)).toBeLessThanOrEqual((MOVE_SPEED * 50) / 1000 + 1e-6);
      last = now;
      const v = p.view()!;
      const where = v.bodyOnBeach ? "beach" : v.bodyCarried ? "carried" : "home";
      if (seenAt.at(-1) !== where) seenAt.push(where);
    }
    expect(seenAt).toEqual(["beach", "carried", "home"]);
    expect(inside).toBe(INSIDE_MS);
    expect(ms).toBeGreaterThan(25_000);
    expect(ms).toBeLessThan(40_000);
    questPlayer(world, beside(VILLAGE_SPOTS[ALDOUS], 22, 0));
    p.act();
    expect(p.dialog()!.text).toContain("Thirteen, Maud");
  });

  it("only his own player sees him walk; Maud waits until he is there", () => {
    const world = questWorld();
    const p = letterGiven(world);
    questPlayer(world, beside(ALDOUS_CAPE_SPOT, -60, 0), { id: "b" });
    p.choose(0);
    for (let i = 0; i < 40; i++) world.tick(50);
    expect(aldous(world, "b").map((b) => b.x)).toEqual([ALDOUS_CAPE_SPOT.x]);
    expect(aldous(world)[0].y).toBeLessThan(ALDOUS_CAPE_SPOT.y - 100);
    questPlayer(world, nearMaud);
    p.act();
    expect(p.read()).toContain("left his lamps");
    expect(p.state()!.step).toBe(STEP.maud);
    const before = world.snapshot().length;
    world.removePlayer("a");
    world.tick(50);
    expect(world.snapshot()).toHaveLength(before - 2); // the player, and its Aldous
  });

  it("who comes back later finds him at Maud's door", () => {
    const world = questWorld();
    const p = questPlayer(world, nearMaud, { state: at(STEP.maud, { linne: "carried" }) });
    world.tick(50);
    expect(p.state()!.linne).toBe("home");
    expect(seen(world, VILLAGE_PLACE)).toContain(ALDOUS);
  });
});

describe("Forty Paces: the misunderstanding", () => {
  it("Maud says that everybody knew, and Joren answers another question than Aldous asks", () => {
    const world = questWorld();
    const p = questPlayer(world, nearMaud, { state: at(STEP.maud) });
    p.act();
    const maud = p.read();
    for (const part of ["out of her apron", TWELFTH_LETTER, "Everybody."]) expect(maud).toContain(part);
    expect(p.state()!.step).toBe(STEP.joren);
    questPlayer(world, nearJoren);
    p.act();
    expect(p.read()).toContain("it could happen one day");
    expect(p.state()!.step).toBe(STEP.asked);
    p.choose("Not now");
    p.act();
    p.choose("I'll come");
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
    for (let t = 0; t < 40_000; t += 50) world.tick(50);
    expect(p.state()!.left).toBe(true);
    questPlayer(world, beside(VILLAGE_SPOTS[ALDOUS], 22, 0));
    expect(seen(world, VILLAGE_PLACE)).toEqual([ALDOUS]);
    p.act();
    expect(p.read()).toContain("They took every cart");
  });

  const walkersOf = (world: World, id = "a") => {
    const hidden = world.hiddenFrom(id);
    return world.snapshot().filter((b) => b.name in PLUNDER_WALKS && !hidden.has(b.id));
  };
  /** Ticks the world, and checks that nobody of the village vanishes, is there twice or jumps. */
  const runSmoothly = (world: World, ms: number) => {
    let before = walkersOf(world);
    for (let t = 0; t < ms; t += 50) {
      world.tick(50);
      const now = walkersOf(world);
      expect(now.map((w) => w.name).sort()).toEqual(Object.keys(PLUNDER_WALKS).sort());
      for (const w of now) {
        const b = before.find((o) => o.name === w.name)!;
        expect(Math.hypot(w.x - b.x, w.y - b.y), w.name).toBeLessThanOrEqual((MOVE_SPEED * 50) / 1000 + 0.01);
      }
      before = now;
    }
  };

  /** Everybody has room of its own, and they stay together. Only checked while all of them are on the road. */
  const expectGroup = (world: World): boolean => {
    const walkers = walkersOf(world);
    if (!walkers.every((w) => w.x > 16250 && w.x < 17850)) return false;
    for (const a of walkers) {
      for (const b of walkers) {
        if (a === b) continue;
        const apart = Math.hypot(a.x - b.x, a.y - b.y);
        expect(apart, `${a.name} and ${b.name}`).toBeGreaterThanOrEqual(2 * BALL_RADIUS);
        expect(apart, `${a.name} and ${b.name}`).toBeLessThan(80);
      }
    }
    return true;
  };
  const runAsGroup = (world: World, ms: number) => {
    let onRoad = 0;
    for (let t = 0; t < ms; t += 250) {
      runSmoothly(world, 250);
      if (expectGroup(world)) onRoad += 250;
    }
    expect(onRoad).toBeGreaterThan(5000);
  };

  it("the whole village walks to the wreck as a group, and goes on when the player stands still", () => {
    const world = questWorld();
    const p = questPlayer(world, nearJoren, { state: at(STEP.asked) });
    questPlayer(world, beside(VILLAGE_SPOTS.Edda, 30, 0), { id: "b" });
    p.act();
    p.choose("I'll come");
    runSmoothly(world, 500);
    expect(walkersOf(world).find((w) => w.name === JOREN)!.x).toBe(VILLAGE_SPOTS[JOREN].x); // not before the talk is over
    p.choose("Go");
    runAsGroup(world, 25_000);
    expect(p.state()!.left).toBe(true);
    for (const w of walkersOf(world)) expect([w.x, w.y]).toEqual([WRECK_SPOTS[w.name].x, WRECK_SPOTS[w.name].y]);
    expect(world.snapshot().filter((b) => b.name === JOREN)).toHaveLength(2); // only those at their spots: the walk is over
    expect(seen(world, VILLAGE_PLACE, "b")).toHaveLength(8); // for somebody else they are at home
  });

  it("who takes a crate before the village is there makes it turn around on the way", () => {
    const world = questWorld();
    const p = questPlayer(world, nearJoren, { state: at(STEP.wreck) });
    world.tick(50);
    questPlayer(world, atHold);
    runSmoothly(world, 10_000);
    p.act();
    p.choose("Take a crate");
    const turned = walkersOf(world).find((w) => w.name === JOREN)!;
    runSmoothly(world, 1500);
    expect(walkersOf(world).find((w) => w.name === JOREN)!.x - turned.x).toBeGreaterThan(200); // towards the village
    runSmoothly(world, 15_000);
    for (const w of walkersOf(world)) expect([w.x, w.y]).toEqual([HOMECOMING_SPOTS[w.name].x, HOMECOMING_SPOTS[w.name].y]);
  });

  it("with the crate the whole village walks home as a group, and goes on when the player stands still", () => {
    const world = questWorld();
    const p = questPlayer(world, atHold, { state: at(STEP.wreck, { left: true }) });
    p.act();
    p.choose("Take a crate");
    expect(walkersOf(world)).toHaveLength(8);
    runAsGroup(world, 25_000);
    expect(p.state()!.step).toBe(STEP.haul);
    for (const w of walkersOf(world)) expect([w.x, w.y]).toEqual([HOMECOMING_SPOTS[w.name].x, HOMECOMING_SPOTS[w.name].y]);
  });

  it("after the sea came nobody is outside, and Maud does not open her door before the sea is beaten", () => {
    const world = questWorld();
    const p = questPlayer(world, beside(MAUD_DOOR, 25, 0), { state: at(STEP.haul, { left: true, attacked: true }) });
    expect(seen(world, VILLAGE_PLACE)).toEqual([]);
    p.act();
    expect(p.read()).toContain("bolted");
    expect(p.state()!.confessed).toBe(false);
  });

  it("the village goes to the wreck, without Aldous, and never before the eyes of the player", () => {
    const world = questWorld();
    questPlayer(world, nearJoren, { state: at(STEP.wreck) });
    expect(seen(world, VILLAGE_PLACE)).toHaveLength(9);
    questPlayer(world, atHold);
    expect(seen(world, HOLD_PLACE)).toEqual(Object.keys(WRECK_SPOTS).sort());
    expect(seen(world, VILLAGE_PLACE)).toEqual([ALDOUS]);
  });

  it("the crate needs a free slot, and when the player has it Aldous has called the sea, and the lamps stand where they stood", () => {
    const world = questWorld();
    const p = questPlayer(world, atHold, { state: at(STEP.wreck), inventory: FULL_OF_FISH });
    p.act();
    p.choose("Take a crate");
    expect(p.state()!.step).toBe(STEP.wreck);
    questPlayer(world, atHold, { inventory: emptyInventory() });
    p.act();
    p.choose("Take a crate");
    expect([p.state()!.step, p.inventory()[0]]).toEqual([STEP.haul, "salvage"]);
    expect(p.hint()).toBeNull(); // one is enough
    expect(seen(world, HOLD_PLACE)).toHaveLength(8); // nobody vanishes while the player looks
    questPlayer(world, beside(LOW_LAMP, 20, 0));
    p.act();
    expect(p.read()).toMatch(/each on its own spot.*carried something heavy/s);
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
    expect(look(beside(ALDOUS_DOOR, 20, 0), at(STEP.asked))).toContain("trail of wet sand goes in");
    expect(look(beside(ALDOUS_DOOR, 20, 0), at(STEP.haul))).toContain("towards the cape");
  });
});

describe("Forty Paces: what every player sees", () => {
  it("is its own: for somebody else Aldous is still on the cape and the village at home", () => {
    const world = questWorld();
    questPlayer(world, nearMaud, { state: at(STEP.done, { ending: "treasure" }) });
    questPlayer(world, beside(VILLAGE_SPOTS.Edda, 30, 0), { id: "b" });
    expect(seen(world, VILLAGE_PLACE, "a")).toEqual([]);
    expect(seen(world, VILLAGE_PLACE, "b")).toHaveLength(8);
    expect(seen(world, ALDOUS_CAPE_SPOT, "b")).toEqual([ALDOUS]);
  });
});

describe("Forty Paces: Maud", () => {
  const confessing = (world: World, inventory = emptyInventory()) => {
    const p = questPlayer(world, nearMaud, { state: at(STEP.confession), inventory, coins: 10 });
    expect(seen(world, VILLAGE_PLACE)).toEqual([]); // she is in her house
    expect(p.hint()).toBe("Press {action} to knock");
    p.act();
    const told = p.read();
    for (const part of ["Forty paces", "no post", "They didn't know", "What did Joren say"]) expect(told).toContain(part);
    expect(p.state()!.confessed).toBe(true);
    expect(p.dialog()!.options).toHaveLength(3);
    return p;
  };

  it("her treasure gives coins and the shell, once", () => {
    const world = questWorld();
    const p = confessing(world);
    p.choose("I need to think");
    p.act();
    p.choose("Take the chest");
    p.read();
    expect([world.progress("a")!.coins, p.view()!.ending, p.view()!.done, p.inventory()]).toEqual([10 + TREASURE_COINS, "treasure", true, holding("driftmoorShell")]);
    expect(p.hint()).toBeNull(); // she is gone
    expect(parseFortyPaces(p.state())).toEqual(p.state());
  });

  it("killing her gives XP in an element of choice and the shell, but no coins", () => {
    const world = questWorld();
    const p = confessing(world);
    const before = world.progress("a")!.styleXp.melee;
    p.choose("Kill her");
    expect(p.dialog()!.options).toHaveLength(7);
    expect(p.state()!.step).toBe(STEP.confession); // not before the element is chosen
    p.choose("Ice");
    const after = world.progress("a")!;
    expect(after.styleXp.melee).toEqual({ ...before, ice: before.ice + DEATH_XP });
    expect([after.coins, p.inventory()[0], p.view()!.ending]).toEqual([10, "driftmoorShell", "death"]);
  });

  it("waits when there is no room for the shell, and gives no second one", () => {
    const world = questWorld();
    const p = confessing(world, FULL_OF_FISH);
    p.choose("Take the chest");
    expect(p.dialog()!.text).toContain("Make some room");
    expect([p.state()!.step, world.progress("a")!.coins]).toEqual([STEP.confession, 10]);
    p.read();
    questPlayer(world, nearMaud, { inventory: emptyInventory().map((_, i) => (i === 3 ? "driftmoorShell" : "fish")) });
    p.act();
    p.choose("Take the chest");
    expect(p.state()!.step).toBe(STEP.done);
    expect(p.inventory().filter((i) => i === "driftmoorShell")).toHaveLength(1);
  });
});

describe("Forty Paces: the lamps afterwards", () => {
  it("all thirteen letters lie there", () => {
    const world = questWorld();
    const p = questPlayer(world, beside(LOW_LAMP, 20, 0), { state: at(STEP.confession) });
    expect(p.view()!.lettersAtLamps).toBe(true);
    p.act();
    expect(p.read()).toContain("thirteen letters lie in a row");
  });
});

describe("Forty Paces: the board about the Tide Warden", () => {
  it("is only there for who defeated him", () => {
    const world = questWorld();
    const { x, y } = BOSS_BOARD_PLACES.warden;
    const before = questPlayer(world, { x, y }, { state: at(STEP.haul, { attacked: true }) });
    expect([before.view()!.wardenBeaten, world.ownState("a")!.hint]).toEqual([false, null]);
    for (const [step, more] of [[STEP.confession, {}], [STEP.done, { ending: "treasure" }]] as const) {
      const after = questWorld();
      const p = questPlayer(after, { x, y }, { state: at(step, more) });
      expect([p.view()!.wardenBeaten, after.ownState("a")!.hint]).toEqual([true, bossBoardHint("warden")]);
      after.jobKey("a", true);
      expect(after.ownState("a")!.events).toContainEqual({ type: "board", board: "warden" });
    }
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

  it("the ways that people walk are free", () => {
    const gear = gearObstacles(MAPS.town);
    for (const way of [...Object.values(ALDOUS_WALK), ...Object.values(HOMECOMING_WALKS), ...Object.values(PLUNDER_WALKS)]) {
      for (let along = 0; along < polylineLength(way); along += 5) {
        const { x, y } = pointAlong(way, along);
        for (const [dx, dy] of [[0, 0], [9, 0], [-9, 0], [0, 9], [0, -9]]) expect([x, y, free(x + dx, y + dy)]).toEqual([x, y, true]);
        // One expect per point: one per object is slow.
        expect(gear.filter((o) => Math.hypot(x - o.x, y - o.y) < o.radius + BALL_RADIUS), `gear at ${x}, ${y}`).toEqual([]);
      }
    }
  });

  it("the people walk over the road where there is one", () => {
    const onRoadPart = (way: readonly { x: number; y: number }[]) => {
      let [onRoad, all] = [0, 0];
      for (let along = 0; along < polylineLength(way); along += 5) {
        const { x, y } = pointAlong(way, along);
        if (x < 16400 || y < 9800) continue; // the beach and the village
        all++;
        if (terrainAtPoint(MAPS.town, x, y) === "ground") onRoad++;
      }
      return onRoad / all;
    };
    expect(onRoadPart(ALDOUS_WALK.toHome)).toBeGreaterThan(0.9);
    for (const walks of [HOMECOMING_WALKS, PLUNDER_WALKS]) {
      const parts = Object.entries(walks).map(([name, way]) => [name, onRoadPart(way)] as const);
      for (const [name, part] of parts) expect(part, name).toBeGreaterThan(0.7); // the group is about as wide as the road
      expect(parts.reduce((sum, [, part]) => sum + part, 0) / parts.length).toBeGreaterThan(0.9);
    }
  });

  it("have room for the people, and for a player next to them", () => {
    for (const { name, spot, place } of PERSON_SPOTS) {
      for (const [dx, dy] of [[0, 0], [10, 0], [-10, 0], [0, 10], [0, -10]]) expect([name, spot, free(place.x + dx, place.y + dy)]).toEqual([name, spot, true]);
    }
    for (const place of [ALDOUS_DOOR, HOLD_PLACE, BODY_PLACE, CART_PLACE, LOW_LAMP, HIGH_LAMP, WESTERN_LIGHTS.high, WESTERN_LIGHTS.low]) {
      expect([[0, 1], [0, -1], [1, 0], [-1, 0]].some(([dx, dy]) => free(place.x + dx * (place.radius + 15), place.y + dy * (place.radius + 15)))).toBe(true);
    }
  });
});

describe("the Driftmoor Shell", () => {
  it("brings the player to the pier from any map, like a recall, where it can summon the Warden, and is not used up", () => {
    const game = new Game(() => 0.5);
    for (const mapId of ["frelyord", "town"] as const) {
      game.removePlayer("a");
      const town = questWorld();
      questPlayer(town, nearMaud, { state: at(STEP.done), inventory: holding("driftmoorShell") });
      game.addPlayer("a", "Alice", { progress: { ...town.progress("a")!, mapId, position: null } });
      game.useItem("a", 0);
      for (let t = 0; t < RECALL_MS + 100; t += 50) game.tick(50);
      expect(game.mapOf("a")).toBe("town");
      const me = game.worldOf("a")!.snapshot().find((b) => b.id === "a")!;
      expect({ x: me.x, y: me.y }).toEqual(SHELL_PLACE);
      expect(game.possessions("a")!.inventory[0]).toBe("driftmoorShell");
      expect(game.ownState("a")!.hint).toBe("Press {action} to summon the Warden");
    }
  });
});
