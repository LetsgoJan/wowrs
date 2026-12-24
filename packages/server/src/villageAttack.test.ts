import { describe, it, expect } from "vitest";
import { allStyles, npcStyle } from "@wowrs/shared";
import { BATTLE_MAP, DROWNED_SAILOR, ELEMENTS, HOMECOMING_SPOTS, LANDING_PLACES, MAPS, MAUD, MOVE_SPEED, NO_INPUT, RECALL_MS, SCREEN_FADE_MS, SEA_MONSTER_NAMES, STRONG_DAMAGE_MULTIPLIER, SUMMON_PLACE, TALISMAN_DROPS, TIDE_WARDEN, VILLAGE_PLACE, countItem, elementDamageMultiplier, emptyBank, emptyInventory, perElement, terrainAtPoint, xpForLevel, type Bank, type CalledNpcType, type Inventory } from "@wowrs/shared";
import { STEP, startFortyPaces, type FortyPacesState } from "./fortyPacesState";
import { Game } from "./game";
import { parseProgress } from "./progress";
import { holdKeys } from "./testKeys";
import { beside, questPlayer } from "./testQuest";
import { testPlayer } from "./testBalls";
import { CENTER, testWorld } from "./testWorld";
import { FIRST_WAVE, QUIET_MS, SEA_MONSTER_TYPES, VillageAttack, WARDEN_PHASES, WARDEN_SAILOR_TYPE, WARDEN_TYPE } from "./villageAttack";
import { World } from "./world";

const home = beside(VILLAGE_PLACE, 60, 60);
const haul = (changes: Partial<FortyPacesState> = {}): FortyPacesState => ({ ...startFortyPaces(), step: STEP.haul, ...changes });
const finished = (): FortyPacesState => haul({ step: STEP.done, attacked: true, ending: "treasure" });
const crate = (): Inventory => emptyInventory().map((_, i) => (i === 0 ? "salvage" : null));
const newGame = () => new Game(() => 0.5);

/** What is around a player: the balls of the world it is in. */
const balls = (game: Game, id = "a") => game.worldOf(id)!.snapshot();
const monsters = (game: Game, id = "a") => balls(game, id).filter((b) => SEA_MONSTER_NAMES.includes(b.name));
const warden = (game: Game, id = "a") => balls(game, id).find((b) => b.name === TIDE_WARDEN);
const inBattle = (game: Game, id = "a") => game.hasBall(id) && game.worldOf(id) !== game.worlds.town;
/** A bit more damage than one phase of the Tide Warden. */
const PHASE_DAMAGE = WARDEN_TYPE.stats.maxHealth + 30;
const run = (game: Game, ms: number) => {
  for (let t = 0; t < ms; t += 50) game.tick(50);
};
/** The screen gets black, the player is in the other copy of the village, and the screen gets normal again. */
const cross = (game: Game) => run(game, 2 * SCREEN_FADE_MS + 200);
/** Brings a crate home. */
function comeHome(game: Game, id = "a", state = haul(), level = 60) {
  const p = questPlayer(game, home, { id, state, inventory: crate(), level });
  cross(game);
  return p;
}
const kill = (game: Game, list: { id: string }[], id = "a") => {
  for (const b of list) game.worldOf(id)!.damage(b.id, 1e6);
};
/** Ends the first wave and waits for the Tide Warden. */
function toWarden(game: Game) {
  kill(game, monsters(game));
  run(game, QUIET_MS + 200);
}
/** Beats the Tide Warden, with all his shields. */
function beatWarden(game: Game) {
  for (let i = 0; i < 10 && warden(game); i++) {
    kill(game, monsters(game).filter((b) => b.name === DROWNED_SAILOR));
    game.tick(50);
    const boss = warden(game);
    if (boss) game.worldOf("a")!.damage(boss.id, PHASE_DAMAGE);
    game.tick(50);
  }
  cross(game);
}

describe("the attack on the village", () => {
  it("begins when a player brings a crate home, and not without one", () => {
    const game = newGame();
    const p = questPlayer(game, home, { state: haul(), level: 60 });
    run(game, 500);
    expect([inBattle(game), p.state()!.attacked]).toEqual([false, false]);
    comeHome(game);
    expect([inBattle(game), p.state()!.attacked, p.inventory()[0]]).toEqual([true, true, null]);
    expect(balls(game).map((b) => b.name).sort()).toEqual(["Player a", ...FIRST_WAVE.map((t) => t.name), ...Object.keys(HOMECOMING_SPOTS)].sort());
    run(game, 4000);
    expect(monsters(game).some((b) => b.health < b.maxHealth)).toBe(true); // the village fights them
  });

  it("the first time the village fights along, but they soon die, and Maud runs into her house", () => {
    const game = newGame();
    comeHome(game);
    const people = () => balls(game).filter((b) => b.name in HOMECOMING_SPOTS).map((b) => b.name);
    expect(people()).toHaveLength(8);
    run(game, 3000);
    expect(people()).not.toContain(MAUD);
    let ms = 3000;
    for (; ms < 30_000 && people().length > 0; ms += 50) {
      game.worldOf("a")!.debug.heal("a");
      game.tick(50);
    }
    expect(ms).toBeLessThan(10_000);
    expect(inBattle(game)).toBe(true);
    const events = game.ownState("a")!.events.flatMap((e) => (e.type === "questNews" ? [e.text] : [])).join(" ");
    for (const part of ["the village runs at it", "You hear the bolt", "Nobody of the village"]) expect(events).toContain(part);
    // They help only a little.
    const lost = FIRST_WAVE.reduce((sum, t) => sum + t.stats.maxHealth, 0) - monsters(game).reduce((sum, m) => sum + m.health, 0);
    expect(monsters(game)).toHaveLength(FIRST_WAVE.length);
    expect(lost).toBeGreaterThan(0);
    expect(lost).toBeLessThan(400);
  });

  it("the Tide Warden gets health back when nobody fights him, but never more than the health bar of his phase", () => {
    let attack!: VillageAttack;
    const world = new World(() => 0.5, BATTLE_MAP, "town", (w) => [(attack = new VillageAttack(w, "a"))]);
    addFighter(world, 60, 0, 8095, 10195); // too far away for him to come
    const runWorld = (ms: number) => {
      for (let t = 0; t < ms; t += 50) world.tick(50);
    };
    const boss = () => world.snapshot().find((b) => b.name === TIDE_WARDEN)!;
    const killOthers = () => {
      for (const b of world.snapshot()) if (b.isNpc && b.name !== TIDE_WARDEN) world.damage(b.id, 1e6);
    };
    attack.start();
    killOthers();
    runWorld(QUIET_MS + 200);
    const full = WARDEN_TYPE.stats.maxHealth;
    for (let phase = 0; phase < WARDEN_PHASES.length; phase++) {
      world.damage(boss().id, 500);
      runWorld(2500);
      expect([boss().phase, boss().health]).toEqual([phase, full - 500]);
      runWorld(20_000);
      expect([boss().phase, boss().health]).toEqual([phase, full]);
      world.damage(boss().id, PHASE_DAMAGE);
      world.tick(50);
      killOthers();
      world.tick(50);
    }
    expect(boss()).toBeUndefined(); // the third bar was the last
  });

  it("nobody of the village is alive when the Tide Warden is there, or when the sea comes again", () => {
    const game = newGame();
    const p = comeHome(game);
    const people = () => balls(game).filter((b) => b.name in HOMECOMING_SPOTS);
    toWarden(game);
    expect(people()).toEqual([]);
    game.startRecall("a");
    run(game, RECALL_MS + 100);
    comeHome(game, "a", p.state());
    expect([inBattle(game), people()]).toEqual([true, []]);
  });

  it("is private: others do not see it, and every player has its own", () => {
    const game = newGame();
    questPlayer(game, beside(home, 40, 0), { id: "b" });
    comeHome(game);
    expect(inBattle(game, "b")).toBe(false);
    expect([monsters(game, "b"), balls(game, "b").some((x) => x.id === "a")]).toEqual([[], false]);
    expect([...game.takeBattleStates()].map(([id, s]) => [id, s.private, s.mapId])).toEqual([["a", "village", "town"]]);
    comeHome(game, "c");
    expect(game.worldOf("c")).not.toBe(game.worldOf("a"));
    kill(game, monsters(game, "c"), "c");
    game.tick(50);
    expect([monsters(game, "c").length, monsters(game).length]).toEqual([0, FIRST_WAVE.length]);
    expect(game.validatePlayerName("Player a").ok).toBe(false); // it is still in the game
  });

  it("the player stays at the same place, its screen gets black, and it hears what happens", () => {
    const game = newGame();
    comeHome(game);
    const me = balls(game).find((b) => b.id === "a")!;
    expect(Math.hypot(me.x - home.x, me.y - home.y)).toBeLessThan(15);
    expect(game.ownState("a")!.events).toEqual([{ type: "fade" }, expect.objectContaining({ type: "questNews" })]);
  });

  it("on the way in and out the player stands still and nothing hurts it; the sea only comes when it sees everything", () => {
    const game = newGame();
    const p = questPlayer(game, home, { state: haul(), inventory: crate(), level: 60 });
    const place = () => (({ x, y, health }) => ({ x, y, health }))(balls(game).find((b) => b.id === "a")!);
    game.tick(50);
    const start = place();
    holdKeys(game, "a", { ...NO_INPUT, left: true });
    run(game, SCREEN_FADE_MS - 150);
    game.damage("a", 50);
    game.startRecall("a");
    expect([inBattle(game), p.hint(), place()]).toEqual([false, null, start]);
    run(game, 300);
    expect([inBattle(game), monsters(game), place()]).toEqual([true, [], start]);
    run(game, SCREEN_FADE_MS);
    expect(monsters(game)).toHaveLength(FIRST_WAVE.length);
    run(game, 500);
    expect(place().x).toBeLessThan(start.x);
  });

  it("nobody can leave the village during the battle: not the player and not the monsters", () => {
    const { left, top, right, bottom } = BATTLE_MAP.bounds!;
    for (const key of ["left", "up", "down", "right"] as const) {
      const game = newGame();
      comeHome(game);
      game.worldOf("a")!.debug.heal("a");
      holdKeys(game, "a", { ...NO_INPUT, [key]: true });
      for (let i = 0; i < 400 && game.hasBall("a"); i++) {
        game.worldOf("a")!.debug.heal("a");
        game.tick(50);
        for (const b of balls(game)) {
          expect(b.x - b.radius).toBeGreaterThanOrEqual(left - 1e-6);
          expect(b.x + b.radius).toBeLessThanOrEqual(right + 1e-6);
          expect(b.y - b.radius).toBeGreaterThanOrEqual(top - 1e-6);
          expect(b.y + b.radius).toBeLessThanOrEqual(bottom + 1e-6);
        }
      }
      expect(inBattle(game)).toBe(true);
    }
  }, 20_000);

  it("the Tide Warden comes after the first wave, and after a moment of quiet", () => {
    const game = newGame();
    comeHome(game);
    kill(game, monsters(game));
    run(game, QUIET_MS - 200);
    expect(monsters(game)).toEqual([]);
    run(game, 400);
    expect(monsters(game).map((b) => b.name)).toEqual([TIDE_WARDEN]);
    game.worldOf("a")!.debug.heal("a");
    const { health } = balls(game).find((b) => b.id === "a")!;
    run(game, 6000);
    expect(balls(game).find((b) => b.id === "a")?.health ?? 0).toBeLessThan(health); // he reaches the player
  });

  it("he has three phases: his shield holds as long as his sailors are there", () => {
    const game = newGame();
    comeHome(game);
    toWarden(game);
    for (let phase = 1; phase < WARDEN_PHASES.length; phase++) {
      game.worldOf("a")!.damage(warden(game)!.id, PHASE_DAMAGE);
      game.tick(50);
      expect([warden(game)!.shielded, warden(game)!.attack]).toEqual([true, WARDEN_PHASES[phase - 1].attack]);
      // A new, full health bar, that nothing can hurt behind the shield.
      game.worldOf("a")!.damage(warden(game)!.id, PHASE_DAMAGE);
      expect([warden(game)!.phase, warden(game)!.health, warden(game)!.maxHealth]).toEqual([phase, WARDEN_TYPE.stats.maxHealth, WARDEN_TYPE.stats.maxHealth]);
      const sailors = monsters(game).filter((b) => b.name === DROWNED_SAILOR);
      expect(sailors.map((b) => b.element)).toEqual(["lava", "lava"]);
      kill(game, [sailors[0]]);
      run(game, 100);
      expect(warden(game)!.shielded).toBe(true);
      kill(game, sailors);
      run(game, 100);
      expect([warden(game)!.shielded, warden(game)!.attack]).toEqual([undefined, WARDEN_PHASES[phase].attack]);
    }
  });

  it("his sailors come out of the sea, not out of him, and go right at the player, also when it is far away", () => {
    let attack!: VillageAttack;
    const world = new World(() => 0.5, BATTLE_MAP, "town", (w) => [(attack = new VillageAttack(w, "a"))]);
    addFighter(world, 60, 0, 8205, 9555); // further from the sea than they can see, with no house in between
    const named = (name: string) => world.snapshot().filter((b) => b.name === name);
    attack.start();
    for (const b of world.snapshot()) if (b.isNpc) world.damage(b.id, 1e6);
    for (let t = 0; t < QUIET_MS + 200; t += 50) world.tick(50);
    world.damage(named(TIDE_WARDEN)[0].id, PHASE_DAMAGE);
    world.tick(50);
    const sailors = named(DROWNED_SAILOR);
    expect(sailors).toHaveLength(2);
    sailors.forEach((s, i) => {
      expect(Math.hypot(s.x - LANDING_PLACES[i].x, s.y - LANDING_PLACES[i].y)).toBeLessThan(20);
    });
    for (const { x, y } of LANDING_PLACES) expect(terrainAtPoint(BATTLE_MAP, x, y)).toBe("shallowWater");
    // They shoot (ranged): the player takes damage.
    const hurt = () => {
      const me = world.snapshot().find((b) => b.id === "a")!;
      return me.health < me.maxHealth;
    };
    for (let t = 0; t < 10_000 && !hurt(); t += 50) world.tick(50);
    expect(hurt()).toBe(true);
  });

  it("when he is beaten the player is back in the shared village, where nobody is outside", () => {
    const game = newGame();
    const p = comeHome(game);
    toWarden(game);
    game.ownState("a");
    beatWarden(game);
    expect([inBattle(game), p.state()!.step]).toEqual([false, STEP.confession]);
    expect(game.ownState("a")!.events.some((e) => e.type === "questNews" && e.text.includes("salt water"))).toBe(true);
    const names = balls(game).filter((n) => n.isNpc && !game.hiddenFrom("a").has(n.id) && Math.hypot(n.x - VILLAGE_PLACE.x, n.y - VILLAGE_PLACE.y) < 400).map((n) => n.name);
    expect(names).toEqual([]);
    expect(game.takeBattleStates().size).toBe(0);
  });

  it("the sea comes again with another crate, for who left with a recall", () => {
    const game = newGame();
    const p = comeHome(game);
    kill(game, monsters(game));
    game.startRecall("a");
    run(game, RECALL_MS + 100);
    expect(inBattle(game)).toBe(false);
    expect(p.state()).toMatchObject({ step: STEP.haul, attacked: true });
    comeHome(game, "a", p.state());
    expect(monsters(game)).toHaveLength(FIRST_WAVE.length);
  });

  it("still tells who died between two ticks (by the debug damage), when the battle is gone already", () => {
    const game = newGame();
    comeHome(game);
    game.damage("a", 1e6);
    game.tick(50);
    expect(game.takeBattleStates().size).toBe(0);
    expect(game.takeDeaths()).toEqual(["a"]);
    expect(game.takePlayerDeaths().map((d) => d.id)).toEqual(["a"]);
    expect([game.takeDeaths(), game.takePlayerDeaths()]).toEqual([[], []]);
  });

  it("is over for a player that dies, recalls or disconnects", () => {
    const game = newGame();
    comeHome(game);
    game.damage("a", 1e6);
    expect(game.takeDeaths()).toEqual(["a"]);
    const [death] = game.takePlayerDeaths();
    expect([death.mapId, death.progress.quests!.fortyPaces!.step]).toEqual(["town", STEP.haul]);
    // Who is dead sees the village like it is for its story, not the people of everybody.
    expect(game.hiddenFor("town", { ...death, quests: death.progress.quests }).size).toBeGreaterThan(15);
    game.tick(50);
    expect(game.takeBattleStates().size).toBe(0);

    comeHome(game, "b");
    kill(game, monsters(game, "b"), "b");
    game.startRecall("b");
    run(game, RECALL_MS + 100);
    expect([game.hasBall("b"), inBattle(game, "b")]).toEqual([true, false]);

    comeHome(game, "c");
    game.removePlayer("c");
    game.tick(50);
    expect([game.hasBall("c"), game.takeBattleStates().size]).toEqual([false, 0]);
  });

  it("all of them are sea monsters", () => {
    for (const t of SEA_MONSTER_TYPES) expect([t.name, t.race, t.element]).toEqual([t.name, "seaMonster", t === WARDEN_SAILOR_TYPE ? "lava" : "water"]);
    expect([...new Set(SEA_MONSTER_TYPES.map((t) => t.name))].sort()).toEqual([...SEA_MONSTER_NAMES].sort());
  });

  it("the sailors of the Warden are strong where he is weak, and faster than a player", () => {
    const best = ELEMENTS.find((e) => elementDamageMultiplier(e, WARDEN_TYPE.element) === STRONG_DAMAGE_MULTIPLIER)!;
    expect(best).toBe("nature");
    expect([elementDamageMultiplier(best, WARDEN_SAILOR_TYPE.element), elementDamageMultiplier(WARDEN_SAILOR_TYPE.element, best)]).toEqual([1, STRONG_DAMAGE_MULTIPLIER]);
    expect(WARDEN_SAILOR_TYPE.speed).toBeGreaterThan(MOVE_SPEED);
  });
});

describe("the Water Talisman", () => {
  /** Beats the Tide Warden with this luck, with these items; returns what the player has then. */
  function loot(random: number, inventory?: Inventory, bank?: Bank) {
    const player = { ...testPlayer("a", VILLAGE_PLACE.x, VILLAGE_PLACE.y), ...(inventory ? { inventory } : {}), ...(bank ? { bank } : {}) };
    let attack!: VillageAttack;
    const world = new World(() => random, MAPS.town, "town", (w) => [(attack = new VillageAttack({ ...w, ball: (id) => (id === "a" ? player : w.ball(id)) }, "a"))]);
    attack.start();
    for (let i = 0; i < 2000 && attack.isOn(); i++) {
      for (const b of world.snapshot()) if (b.isNpc && !b.shielded) world.damage(b.id, b.name === TIDE_WARDEN ? PHASE_DAMAGE : 1e6);
      world.tick(50);
    }
    expect(attack.isOn()).toBe(false);
    return player;
  }
  const full = () => emptyInventory().map(() => "fish" as const);

  it("is a drop of 1 in 80 of the Tide Warden", () => {
    expect(TALISMAN_DROPS.waterTalisman.chance).toBe(1 / 80);
    expect(loot(0.0124).inventory).toContain("waterTalisman");
    expect(loot(0.0126, emptyInventory()).inventory).not.toContain("waterTalisman");
  });

  it("goes into the bank when the inventory is full", () => {
    expect(loot(0, full(), emptyBank()).bank).toContainEqual({ item: "waterTalisman", count: 1 });
    expect(loot(0, full(), emptyBank().map(() => ({ item: "fish", count: 1 }))).inventory).toEqual(full());
  });
});

describe("summoning the Warden", () => {
  it("who finished the quest can do it on the pier, as often as it wants, without a new reward", () => {
    const game = newGame();
    const p = questPlayer(game, SUMMON_PLACE, { state: finished(), level: 60, coins: 5 });
    for (let i = 0; i < 2; i++) {
      p.act();
      p.choose("Leave it");
      p.act();
      p.choose("Summon");
      cross(game);
      expect([inBattle(game), monsters(game).length]).toEqual([true, FIRST_WAVE.length]);
      toWarden(game);
      beatWarden(game);
      expect([inBattle(game), p.state()]).toEqual([false, finished()]);
      expect([game.progress("a")!.coins, p.inventory().every((item) => item === null)]).toEqual([5, true]);
    }
  });

  it("nobody else can", () => {
    const game = newGame();
    expect(questPlayer(game, SUMMON_PLACE).hint()).toBeNull();
    expect(questPlayer(game, SUMMON_PLACE, { state: haul({ step: STEP.confession, attacked: true }) }).hint()).toBeNull();
  });
});

const potionsLeft = (world: World) => countItem(world.possessions("a")!.inventory, "healthPotion");

/** Alice with this level in every element and this many health potions. */
function addFighter(world: World, level: number, potions: number, x: number, y: number) {
  const inventory = emptyInventory().map((_, i) => (i < potions ? ("healthPotion" as const) : null));
  const progress = { ...parseProgress("{}", "nature"), styleXp: allStyles(perElement(xpForLevel(level))), unlockedSpells: [...ELEMENTS], mapId: world.mapId, position: { x, y }, inventory };
  world.addPlayer("a", "Alice", { progress });
}

/** Drinks a potion when the health is at or below this part of the max (the server refuses it during the cooldown). */
function drink(world: World, below: number) {
  const me = world.snapshot().find((b) => b.id === "a");
  const slot = world.possessions("a")?.inventory.indexOf("healthPotion") ?? -1;
  if (me && slot >= 0 && me.health <= me.maxHealth * below) world.items.useItem("a", slot);
}

/** Aims at a ball (holding the mouse button on it), or lets go. */
function aimAt(world: World, ball: { x: number; y: number } | undefined) {
  world.aim("a", ball ? { x: ball.x, y: ball.y } : null);
}

/**
 * Fights one monster with nature from full health, in the combat style of the monster (so neither side has the bonus of
 * the combat styles), and drinks only when it gets dangerous; returns the potions left, or null when it lost.
 */
function duel(type: CalledNpcType, level: number, potions: number): number | null {
  const world = testWorld();
  addFighter(world, level, potions, CENTER, CENTER);
  world.setStyle("a", npcStyle(type));
  const id = world.spawnNpcAt({ ...type, spawnMarker: "goblinSpawn" }, CENTER + type.radius + 10, CENTER);
  for (let i = 0; i < 8000 && world.hasBall(id) && world.hasBall("a"); i++) {
    drink(world, 0.35);
    aimAt(world, world.snapshot().find((b) => b.id === id));
    world.tick(50);
  }
  return world.hasBall("a") && !world.hasBall(id) ? potionsLeft(world) : null;
}

/**
 * Plays the attack like a good player: an inventory full of potions, the first wave one by one with a rest after each, nature
 * in melee against the Warden, air with ranged against his sailors (shooting the nearest), and a rest after each shield.
 */
function playWell(level: number): { won: boolean; potions: number } {
  let potions = emptyInventory().length;
  for (const type of FIRST_WAVE) {
    const left = duel(type, level, potions);
    if (left === null) return { won: false, potions: 0 };
    potions = left;
  }
  let attack!: VillageAttack;
  const world = new World(() => 0.5, BATTLE_MAP, "town", (w) => [(attack = new VillageAttack(w, "a"))]);
  addFighter(world, level, potions, home.x, home.y);
  attack.start();
  world.tick(50);
  for (const b of world.snapshot()) if (b.isNpc) world.damage(b.id, 1e6); // the first wave was fought above
  let shielded = false;
  for (let i = 0; i < 20_000 && attack.isOn() && world.hasBall("a"); i++) {
    const boss = world.snapshot().find((b) => b.name === TIDE_WARDEN);
    if (shielded && boss && !boss.shielded) {
      const me = world.takePlayer("a")!;
      me.health = me.maxHealth;
      world.putPlayer(me);
    }
    shielded = !!boss?.shielded;
    world.setElement("a", shielded ? "air" : "nature");
    world.setStyle("a", shielded ? "ranged" : "melee");
    const me = world.snapshot().find((b) => b.id === "a");
    const sailors = world.snapshot().filter((b) => b.name === DROWNED_SAILOR);
    const nearest = me && sailors.sort((p, q) => Math.hypot(p.x - me.x, p.y - me.y) - Math.hypot(q.x - me.x, q.y - me.y))[0];
    aimAt(world, shielded ? nearest : boss);
    drink(world, 0.8);
    world.tick(50);
  }
  return world.hasBall("a") && !attack.isOn() ? { won: true, potions: potionsLeft(world) } : { won: false, potions: 0 };
}

describe("the balance of the attack, for who fights the monsters one by one and has an inventory full of health potions", () => {
  // With melee only this was level 40; shooting the sailors through the shielded Warden, one at a time, makes it easier.
  it("at an average level of 37 it is just possible: every potion is needed", () => {
    expect(playWell(37)).toEqual({ won: true, potions: 0 });
  }, 30_000);

  it("is too much at level 20, 30 and 36", () => {
    for (const level of [20, 30, 36]) expect(playWell(level).won).toBe(false);
  }, 30_000);

  it("leaves room at level 50", () => {
    const { won, potions } = playWell(50);
    expect([won, potions > 0]).toEqual([true, true]);
  }, 30_000);
});
