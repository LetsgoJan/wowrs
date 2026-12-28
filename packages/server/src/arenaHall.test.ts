import { describe, expect, it } from "vitest";
import {
  ARENA,
  ARENA_BOARD_PLACE,
  ARENA_CHANGED_MS,
  ARENA_COUNTDOWN_MS,
  ARENA_NOTICES,
  ARENA_SAFE_MS,
  BALANCED_LEVEL,
  BALANCED_TOTAL_LEVEL,
  BARRACKS,
  ELEMENTS,
  NO_INPUT,
  TICK_MS,
  allStyles,
  emptyInventory,
  inArena,
  perElement,
  playerAttack,
  playerMaxHealth,
  xpForLevel,
  type ArenaSettings,
} from "@prymoris/shared";
import { Game } from "./game";
import { parseProgress, serializeProgress } from "./progress";
import { openMap } from "./testBalls";

const DUEL: ArenaSettings = { mode: "duel", levels: "own", stake: 100 };
const RANKED: ArenaSettings = { mode: "ranked", levels: "balanced", stake: 0 };

/** Players in the barracks at the back door, with 500 coins and level 20 (or another level) in everything. */
function setup(settings: ArenaSettings | null, levels: Record<string, number> = { a: 20, b: 20 }) {
  const game = new Game(() => 0, { frelyord: openMap(30) });
  for (const [id, level] of Object.entries(levels)) add(game, id, level);
  if (settings) {
    expect(game.arena.change(settings)).toBeNull();
    run(game, ARENA_CHANGED_MS);
  }
  return game;
}

function add(game: Game, id: string, level = 20, name = `Player ${id}`, at: { x: number; y: number } = BARRACKS.back!.inside.arrive) {
  const added = game.addPlayer(id, name, {
    progress: { styleXp: allStyles(perElement(xpForLevel(level))), unlockedSpells: ["earth"], element: "earth", mapId: "barracks", position: { ...at }, health: null, coins: 500, inventory: emptyInventory(), teleportUnlocked: false, scrollBought: false },
  });
  expect(added.ok).toBe(true);
}

/** `step`: how much time passes per tick. A long time goes faster in bigger steps. */
function run(game: Game, ms: number, step = TICK_MS) {
  for (let t = 0; t < ms; t += step) game.tick(step);
}

const see = (game: Game, id: string) => game.worldOf(id)!.snapshot().find((b) => b.id === id)!;
const isInside = (game: Game, id: string) => game.mapOf(id) === "town" && inArena("town", see(game, id).x, see(game, id).y);
const coins = (game: Game, id: string) => game.possessions(id)!.coins;
const news = (game: Game, id: string) => game.ownState(id)!.events.flatMap((e) => ("text" in e ? [e.text] : []));

function useDoor(game: Game, ...ids: string[]) {
  for (const id of ids) {
    game.jobKey(id, true);
    game.jobKey(id, false);
  }
}

/** Two players in a match that has started. */
function fighting(settings: ArenaSettings, levels?: Record<string, number>) {
  const game = setup(settings, levels);
  useDoor(game, "a", "b");
  run(game, ARENA_COUNTDOWN_MS);
  return game;
}

describe("the board in the barracks", () => {
  it("opens the settings with E", () => {
    const game = setup(null, {});
    add(game, "a", 20, "Player a", { x: ARENA_BOARD_PLACE.x - 5, y: ARENA_BOARD_PLACE.y + 10 });
    expect(game.ownState("a")!.hint).toBe("Press {action} to open the arena settings");
    game.jobKey("a", true);
    expect(game.ownState("a")!.events).toContainEqual({ type: "arenaBoard" });
  });

  it("changes the settings only for who stands at it, and only while the arena is empty", () => {
    const game = setup(null);
    add(game, "far", 20, "Player far", BARRACKS.inside.arrive);
    game.setArena("far", DUEL);
    expect(game.arena.settings.mode).toBe("freeForAll");
    game.setArena("a", DUEL);
    expect(game.arena.settings).toEqual(DUEL);
    run(game, ARENA_CHANGED_MS);
    useDoor(game, "b");
    game.setArena("a", RANKED);
    expect(game.arena.settings).toEqual(DUEL);
    expect(news(game, "a")).toContain(ARENA_NOTICES.notEmpty);
    useDoor(game, "b");
    game.setArena("a", RANKED);
    expect(game.arena.settings).toEqual(RANKED);
  });

  it("keeps the door closed for a moment after a change", () => {
    const game = setup(null);
    game.setArena("a", DUEL);
    useDoor(game, "b");
    expect(game.mapOf("b")).toBe("barracks");
    expect(news(game, "b")).toContain(ARENA_NOTICES.justChanged);
    run(game, ARENA_CHANGED_MS);
    useDoor(game, "b");
    expect(isInside(game, "b")).toBe(true);
  });
});

describe("a free for all", () => {
  it("lets everybody in", () => {
    const game = setup(null, { a: 1, b: 20, c: 99 });
    useDoor(game, "a", "b", "c");
    expect(["a", "b", "c"].every((id) => isInside(game, id))).toBe(true);
    expect(see(game, "a").maxHealth).toBe(100);
    expect(game.arena.takeFinished()).toEqual([]);
  });

  it("with balanced levels everybody is as strong, with every element, and has its own levels again outside", () => {
    const game = setup({ mode: "freeForAll", levels: "balanced", stake: 0 }, { a: 1, b: 99 });
    const own = see(game, "a");
    game.damage("a", 50); // half of its health
    useDoor(game, "a", "b");
    for (const id of ["a", "b"]) {
      expect(see(game, id)).toMatchObject({ balanced: true, maxHealth: playerMaxHealth(BALANCED_TOTAL_LEVEL), attack: playerAttack(BALANCED_LEVEL), totalLevel: BALANCED_TOTAL_LEVEL, availableSpells: [...ELEMENTS] });
    }
    expect(see(game, "a").health).toBeCloseTo(playerMaxHealth(BALANCED_TOTAL_LEVEL) / 2);
    expect(see(game, "a").styleXp).toEqual(own.styleXp);
    expect(game.progress("a")!.health).toBeCloseTo(50);
    game.tick(TICK_MS);
    useDoor(game, "a");
    expect(see(game, "a")).toMatchObject({ maxHealth: 100, attack: own.attack, totalLevel: own.totalLevel, availableSpells: ["earth"] });
    expect(see(game, "a").health).toBeCloseTo(50);
    expect(see(game, "a").balanced).toBeUndefined();
  });

  it("with balanced levels talismans and armour do nothing", () => {
    const lost = (levels: "own" | "balanced") => {
      const game = setup({ mode: "freeForAll", levels, stake: 0 }, { a: 50, b: 50 });
      Object.assign(game.worlds.barracks.player("a")!, { element: "fire", equipment: { amulet: "fireTalisman" } });
      Object.assign(game.worlds.barracks.player("b")!, { equipment: { head: "fireHelmet", chest: "fireArmour" } });
      useDoor(game, "a", "b");
      for (const [id, dx] of [["a", 0], ["b", 15]] as const) Object.assign(game.worlds.town.player(id)!, { x: ARENA.x + dx, y: ARENA.y });
      run(game, ARENA_SAFE_MS);
      game.aim("a", { x: ARENA.x + 15, y: ARENA.y });
      game.tick(TICK_MS);
      return see(game, "b").maxHealth - see(game, "b").health;
    };
    expect(lost("own")).toBeCloseTo(59 * 1.25 * 1.1 / 1.02, 0);
    expect(lost("balanced")).toBeCloseTo(59 * 1.25, 0);
  });
});

describe("a duel", () => {
  it("lets the first player wait without paying, and leave again", () => {
    const game = setup(DUEL);
    useDoor(game, "a");
    expect(news(game, "a")).toContain(ARENA_NOTICES.waiting);
    expect(coins(game, "a")).toBe(500);
    useDoor(game, "a");
    expect(game.mapOf("a")).toBe("barracks");
    expect(coins(game, "a")).toBe(500);
  });

  it("starts with the second player: both pay, have full health and stand still for the countdown", () => {
    const game = setup(DUEL);
    game.damage("a", 50);
    useDoor(game, "a", "b");
    expect([coins(game, "a"), coins(game, "b")]).toEqual([400, 400]);
    expect(see(game, "a").health).toBe(see(game, "a").maxHealth);
    const { x } = see(game, "a");
    expect(see(game, "b").x - x).toBeGreaterThan(200);
    game.setInput("a", { ...NO_INPUT, right: true }, 1);
    game.setStyle("a", "ranged");
    game.aim("a", { x: ARENA.x, y: ARENA.y });
    run(game, ARENA_COUNTDOWN_MS - 2 * TICK_MS);
    expect(see(game, "a")).toMatchObject({ x, speedFactor: 0, shielded: true });
    expect(game.worlds.town.takeProjectileEvents().projectiles).toEqual([]);
    run(game, 4 * TICK_MS);
    expect(see(game, "a").shielded).toBeUndefined();
    expect(game.worlds.town.takeProjectileEvents().projectiles.length).toBeGreaterThan(0);
    expect(news(game, "b")).toEqual(["The fight starts in 5", "The fight starts in 4", "The fight starts in 3", "The fight starts in 2", "The fight starts in 1", "Fight!"]);
  });

  it("keeps a third player and one that cannot pay out", () => {
    const game = setup(DUEL, { a: 20, b: 20, c: 20 });
    game.worlds.barracks.player("c")!.coins = 99;
    useDoor(game, "c");
    expect(news(game, "c")).toContain(ARENA_NOTICES.tooPoor);
    game.worlds.barracks.player("c")!.coins = 500;
    useDoor(game, "a", "b", "c");
    expect(game.mapOf("c")).toBe("barracks");
    expect(news(game, "c")).toContain(ARENA_NOTICES.full);
    expect(game.ownState("c")!.hint).toBe(ARENA_NOTICES.full);
  });

  it("nobody can leave: not by the door and not by recalling", () => {
    const game = fighting(DUEL);
    Object.assign(game.worlds.town.player("a")!, BARRACKS.back!.outside.arrive);
    news(game, "a");
    useDoor(game, "a");
    game.startRecall("a");
    expect(isInside(game, "a")).toBe(true);
    expect(news(game, "a")).toEqual([ARENA_NOTICES.fighting, ARENA_NOTICES.fighting]);
    expect(game.setFreeCamera("a", true)).toBe(false);
  });

  it("the winner gets both stakes and is in the barracks; the arena is free again", () => {
    const game = fighting(DUEL);
    run(game, 3000);
    game.damage("a", 30);
    game.damage("b", 10_000);
    game.tick(TICK_MS);
    expect(game.mapOf("a")).toBe("barracks");
    expect(see(game, "a").health).toBe(see(game, "a").maxHealth);
    expect(coins(game, "a")).toBe(600);
    const [death] = game.takePlayerDeaths();
    expect(death.progress).toMatchObject({ coins: 400, mapId: "barracks" });
    expect(death.progress.counts ?? {}).toEqual({});
    const [{ match, players }] = game.arena.takeFinished();
    expect(match).toMatchObject({ mode: "duel", levels: "own", stake: 100, winner: 0, fighters: [{ name: "Player a" }, { name: "Player b" }] });
    expect(match.durationMs).toBeGreaterThanOrEqual(3000);
    expect(match.durationMs).toBeLessThan(3000 + 4 * TICK_MS);
    expect(players).toEqual([
      { id: "a", text: "You won against Player b! You win 100 coins." },
      { id: "b", text: "You lost against Player a. You lose 100 coins." },
    ]);
    expect(game.arena.inside()).toEqual([]);
    expect(game.arena.change(RANKED)).toBeNull();
    expect(game.startRecall("a")).toBeUndefined();
    expect(see(game, "a").recall).toBe(0);
  });

  it("is a draw when both die at the same time: both keep their stake", () => {
    const game = fighting(DUEL);
    game.damage("a", 10_000);
    game.damage("b", 10_000);
    game.tick(TICK_MS);
    expect(game.takePlayerDeaths().map((d) => d.progress.coins)).toEqual([500, 500]);
    expect(game.arena.takeFinished()[0].match.winner).toBeNull();
  });

  it("is lost by who leaves the game", () => {
    const game = fighting(DUEL);
    game.forfeit("a");
    expect(game.progress("a")!.coins).toBe(400);
    game.removePlayer("a");
    expect(coins(game, "b")).toBe(600);
    expect(game.mapOf("b")).toBe("barracks");
    expect(game.arena.takeFinished().map((f) => f.match.winner)).toEqual([1]);
  });

  it("saves the stake with its player while it goes on, so nothing is lost when the server stops", () => {
    const game = fighting(DUEL);
    expect(["a", "b"].map((id) => game.progress(id)!.coins)).toEqual([500, 500]);
  });

  it("does not count when a developer changes the character of a player: nobody loses coins", () => {
    const game = fighting(DUEL);
    game.replacePlayer("a", "Player a", game.progress("a")!);
    expect([coins(game, "a"), coins(game, "b")]).toEqual([500, 500]);
    expect(["a", "b"].map((id) => game.mapOf(id))).toEqual(["barracks", "barracks"]);
    expect(game.arena.takeFinished()).toEqual([]);
  });

  it("has no time limit", () => {
    const game = fighting({ ...DUEL, stake: 0 });
    run(game, 6 * 60_000, 10 * TICK_MS);
    expect(game.arena.isFighting("a")).toBe(true);
  });
});

describe("a ranked match", () => {
  it("is fought with balanced levels and changes both ratings, also in what is saved", () => {
    const game = fighting(RANKED, { a: 1, b: 99 });
    expect(see(game, "a").maxHealth).toBe(see(game, "b").maxHealth);
    game.damage("b", 10_000);
    game.tick(TICK_MS);
    expect(game.arenaRecord("a")).toEqual({ rating: 1030, wins: 1, losses: 0, draws: 0 });
    expect(see(game, "a").maxHealth).toBe(100);
    const [death] = game.takePlayerDeaths();
    expect(death.progress.arena).toEqual({ rating: 970, wins: 0, losses: 1, draws: 0 });
    expect(parseProgress(serializeProgress(death.progress), "fire").arena).toEqual(death.progress.arena);
    const [{ match, players }] = game.arena.takeFinished();
    expect(match.fighters).toEqual([{ name: "Player a", rating: 1030, change: 30 }, { name: "Player b", rating: 970, change: -30 }]);
    expect(players[0].text).toBe("You won against Player b! Arena rating: 1030 (+30).");
    game.addPlayer("b", death.name, { progress: death.progress });
    expect(game.arenaRecord("b")!.rating).toBe(970);
  });

  it("is not for guests", () => {
    const game = setup(RANKED, {});
    add(game, "g", 20, "Guest 1234");
    useDoor(game, "g");
    expect(game.mapOf("g")).toBe("barracks");
    expect(news(game, "g")).toContain(ARENA_NOTICES.guest);
    expect(game.arenaRecord("g")).toBeNull();
  });
});
