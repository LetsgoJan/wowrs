import { describe, it, expect } from "vitest";
import { ARENA, ARENA_POTION_NOTICE, ARENA_SAFE_MS, ARENA_STAY_MS, ARENA_STAY_NOTICE, BALL_RADIUS, BARRACKS, MELEE_RANGE, REGEN_DELAY_MS, NO_INPUT, RECALL_MS, TICK_MS, emptyInventory, inArena, playerSpawnPoint, BARRACKS_MAP, xpForLevel, perElement, allStyles, type CombatStyle } from "@prymoris/shared";
import { Game } from "./game";
import { openMap } from "./testBalls";

/** The real town and barracks. Every player is an earth player of level 20 in the barracks, inside its back door. */
function setup(...names: string[]) {
  const game = new Game(() => 0, { frelyord: openMap(30) });
  for (const name of names) add(game, name);
  return game;
}

function add(game: Game, id: string, place: { mapId: "barracks" | "town"; x: number; y: number } = { mapId: "barracks", ...BARRACKS.back!.inside.arrive }) {
  const added = game.addPlayer(id, `Player ${id}`, {
    progress: {
      styleXp: allStyles(perElement(xpForLevel(20))),
      unlockedSpells: ["earth"],
      element: "earth",
      mapId: place.mapId,
      position: { x: place.x, y: place.y },
      health: null,
      coins: 7,
      inventory: emptyInventory(),
      teleportUnlocked: false,
      scrollBought: false,
    },
  });
  expect(added.ok).toBe(true);
}

/** Runs the game this long, a little more than exactly. */
function run(game: Game, ms: number) {
  for (let t = 0; t < ms; t += TICK_MS) game.tick(TICK_MS);
}

const see = (game: Game, id: string) => game.worlds[game.mapOf(id)!].snapshot().find((b) => b.id === id)!;

/** Puts players in the arena, this far from its middle, without the protection of coming in. */
function inside(game: Game, places: Record<string, [number, number]>) {
  for (const [id, [dx, dy]] of Object.entries(places)) {
    const ball = game.worlds[game.mapOf(id)!].takePlayer(id)!;
    game.worlds.town.putPlayerOnSpawn(ball, { x: ARENA.x + dx, y: ARENA.y + dy });
  }
  run(game, ARENA_SAFE_MS);
}

/** Two players that fight each other from now on. */
function fighting(style: CombatStyle = "melee") {
  const game = setup("a", "b");
  for (const id of ["a", "b"]) game.setStyle(id, style);
  inside(game, { a: [0, 0], b: [500, 0] });
  // Now next to each other: a protected player would not be hit.
  const ball = game.worlds.town.takePlayer("b")!;
  ball.x = ARENA.x + 15;
  game.worlds.town.putPlayer(ball);
  game.aim("a", { x: ARENA.x + 15, y: ARENA.y });
  game.aim("b", { x: ARENA.x, y: ARENA.y });
  return game;
}

describe("the back door of the barracks", () => {
  it("E at it goes into the arena, and E there goes back in", () => {
    const game = setup("a");
    expect(game.ownState("a")!.hint).toBe("Press {action} to enter the arena");
    game.jobKey("a", true);
    expect(game.mapOf("a")).toBe("town");
    expect(inArena("town", see(game, "a").x, see(game, "a").y)).toBe(true);
    game.jobKey("a", false);
    expect(game.ownState("a")!.hint).toBe("Press {action} to leave the arena");
    game.jobKey("a", true);
    expect(game.mapOf("a")).toBe("barracks");
    expect(see(game, "a").shielded).toBeUndefined();
  });
});

describe("fighting in the arena", () => {
  it("players hurt each other with melee, without XP", () => {
    const game = fighting();
    const xp = see(game, "a").elementXp.earth;
    run(game, 500);
    for (const id of ["a", "b"]) {
      expect(see(game, id).health).toBeLessThan(see(game, id).maxHealth);
      expect(see(game, id).elementXp.earth).toBe(xp);
    }
  });

  it.each(["ranged", "magic"] as const)("%s hits another player, not the shooter, without XP", (style) => {
    const game = setup("a", "b");
    game.setStyle("a", style);
    inside(game, { a: [0, 0], b: [80, 0] });
    const xp = see(game, "a").elementXp.earth;
    game.aim("a", { x: ARENA.x + 80, y: ARENA.y });
    run(game, 1500);
    expect(see(game, "b").health).toBeLessThan(see(game, "b").maxHealth);
    expect(see(game, "a").health).toBe(see(game, "a").maxHealth);
    expect(see(game, "a").elementXp.earth).toBe(xp);
  });

  it("outside the arena players do not hurt each other, not with melee and not with projectiles", () => {
    const game = setup();
    const place = { mapId: "town" as const, x: 13910, y: 5080 }; // on the grass north of it
    add(game, "a", place);
    add(game, "b", { ...place, x: place.x + 15 });
    game.setStyle("b", "ranged");
    game.aim("a", { x: place.x + 15, y: place.y });
    game.aim("b", { x: place.x, y: place.y });
    run(game, 1500);
    for (const id of ["a", "b"]) expect(see(game, id).health).toBe(see(game, id).maxHealth);
  });

  it("a player outside does not hurt one inside", () => {
    const game = setup("b");
    add(game, "a", { mapId: "town", x: ARENA.x, y: ARENA.y - 210 });
    expect(inArena("town", see(game, "a").x, see(game, "a").y)).toBe(false);
    inside(game, { b: [0, -160] });
    game.setStyle("a", "ranged");
    game.aim("a", { x: ARENA.x, y: ARENA.y });
    run(game, 1500);
    expect(see(game, "b").health).toBe(see(game, "b").maxHealth);
  });
});

describe("the size of a swing", () => {
  it("is twice as big in the arena: it hits a player up to 80 units away", () => {
    const hurt = (distance: number) => {
      const game = setup("a", "b");
      inside(game, { a: [0, 0], b: [distance, 0] });
      game.aim("a", { x: ARENA.x + distance, y: ARENA.y });
      run(game, 100);
      return see(game, "b").health < see(game, "b").maxHealth;
    };
    expect([hurt(2 * MELEE_RANGE + BALL_RADIUS - 1), hurt(2 * MELEE_RANGE + BALL_RADIUS + 1)]).toEqual([true, false]);
  });

  it("is normal elsewhere", () => {
    const game = setup();
    add(game, "a", { mapId: "town", x: 13910, y: 5080 }); // on the grass north of it
    game.aim("a", { x: 13925, y: 5080 });
    game.tick(TICK_MS);
    expect(game.worlds.town.takeSwings().map((s) => s.range)).toEqual([MELEE_RANGE]);
  });
});

describe("healing in the arena", () => {
  it("does not happen by itself; outside it goes on again", () => {
    const game = setup("a");
    inside(game, { a: [0, 0] });
    game.damage("a", 50);
    const { health } = see(game, "a");
    run(game, REGEN_DELAY_MS + 2000);
    expect(see(game, "a").health).toBe(health);
    const ball = game.worlds.town.takePlayer("a")!;
    game.worlds.town.putPlayerOnSpawn(ball, { x: 13910, y: 5080 });
    run(game, REGEN_DELAY_MS + 1000);
    expect(see(game, "a").health).toBeGreaterThan(health);
  });

  it("does not work with a health potion, which is kept", () => {
    const game = setup("a");
    inside(game, { a: [0, 0] });
    const ball = game.worlds.town.takePlayer("a")!;
    ball.inventory![0] = "healthPotion";
    game.worlds.town.putPlayer(ball);
    game.damage("a", 50);
    const { health } = see(game, "a");
    game.ownState("a");
    game.drinkPotion("a");
    game.useItem("a", 0);
    expect(see(game, "a").health).toBe(health);
    const { events } = game.ownState("a")!;
    expect(events).toContainEqual({ type: "notice", text: ARENA_POTION_NOTICE });
    expect(events!.some((e) => e.type === "potionCooldown")).toBe(false);
    expect(game.worlds.town.possessions("a")!.inventory[0]).toBe("healthPotion");
  });
});

describe("coming into the arena", () => {
  it("nothing hurts a player for 3 seconds", () => {
    const game = setup("a", "b");
    inside(game, { b: [0, 0] });
    const ball = game.worlds.barracks.takePlayer("a")!;
    game.worlds.town.putPlayerOnSpawn(ball, { x: ARENA.x + 15, y: ARENA.y });
    game.aim("b", { x: ARENA.x + 15, y: ARENA.y });
    run(game, ARENA_SAFE_MS - 500);
    expect(see(game, "a").shielded).toBe(true);
    expect(see(game, "a").health).toBe(see(game, "a").maxHealth);
    run(game, 1500);
    expect(see(game, "a").shielded).toBeUndefined();
    expect(see(game, "a").health).toBeLessThan(see(game, "a").maxHealth);
  });

  it("shooting ends the protection", () => {
    const game = setup("a");
    game.setStyle("a", "ranged");
    game.jobKey("a", true);
    game.tick(TICK_MS);
    expect(see(game, "a").shielded).toBe(true);
    game.aim("a", { x: ARENA.x, y: ARENA.y });
    game.tick(TICK_MS);
    expect(see(game, "a").shielded).toBeUndefined();
  });

  it("a swing with melee ends it; walking into another player, or being hit at, does not", () => {
    const game = setup("a", "b");
    for (const [id, dx] of [["a", 0], ["b", 10]] as const) {
      game.worlds.town.putPlayerOnSpawn(game.worlds.barracks.takePlayer(id)!, { x: ARENA.x + dx, y: ARENA.y });
    }
    game.setInput("a", { ...NO_INPUT, right: true }, 1);
    game.tick(TICK_MS);
    expect(see(game, "a").shielded).toBe(true);
    game.aim("a", { x: ARENA.x + 100, y: ARENA.y });
    game.tick(TICK_MS);
    expect(see(game, "b").health).toBe(see(game, "b").maxHealth);
    expect(see(game, "a").shielded).toBeUndefined();
    expect(see(game, "b").shielded).toBe(true);
  });
});

describe("leaving the arena", () => {
  it("the door and recalling do not work within 5 seconds after a hit, and then they do", () => {
    const game = setup("a", "b");
    inside(game, { a: [0, 0], b: [500, 0] });
    const hit = game.worlds.town.takePlayer("a")!;
    Object.assign(hit, { ...BARRACKS.back!.outside.arrive, rival: { id: "b", msAgo: 0 } });
    game.worlds.town.putPlayer(hit);
    game.ownState("a");
    game.jobKey("a", true);
    game.jobKey("a", false);
    expect(game.mapOf("a")).toBe("town");
    expect(game.ownState("a")!.events).toContainEqual({ type: "notice", text: ARENA_STAY_NOTICE });
    game.startRecall("a");
    expect(see(game, "a").recall).toBeUndefined();
    run(game, ARENA_STAY_MS);
    game.jobKey("a", true);
    expect(game.mapOf("a")).toBe("barracks");
  });

  it("a hit is remembered: melee and projectiles both keep the target there", () => {
    const game = fighting();
    run(game, 200);
    game.startRecall("a");
    expect(game.ownState("a")!.events).toContainEqual({ type: "notice", text: ARENA_STAY_NOTICE });
  });

  it("without a hit recalling works as usual", () => {
    const game = setup("a");
    inside(game, { a: [0, 0] });
    game.startRecall("a");
    run(game, RECALL_MS + TICK_MS);
    expect(inArena("town", see(game, "a").x, see(game, "a").y)).toBe(false);
  });

  it("who left the game in the arena comes back in the barracks, with its health", () => {
    const game = setup("a");
    inside(game, { a: [0, 0] });
    game.damage("a", 10);
    const progress = game.progress("a")!;
    game.removePlayer("a");
    game.addPlayer("a2", "Player a", { progress });
    expect(game.mapOf("a2")).toBe("barracks");
    expect(see(game, "a2")).toMatchObject(playerSpawnPoint(BARRACKS_MAP));
    expect(see(game, "a2").health).toBe(progress.health);
  });
});

describe("dying in the arena", () => {
  it("costs nothing, is no death or kill for the leaderboard, and respawns in the barracks with full health", () => {
    const game = fighting();
    game.damage("b", see(game, "b").health - 1);
    game.ownState("a");
    run(game, 500);
    expect(game.hasBall("b")).toBe(false);
    expect(game.ownState("a")!.events).toContainEqual({ type: "questNews", text: "You defeated Player b!" });
    expect(game.progress("a")).toMatchObject({ coins: 7 });
    expect(game.progress("a")!.counts ?? {}).toEqual({});
    const [death] = game.takePlayerDeaths();
    expect(death.progress).toMatchObject({ mapId: "barracks", position: null, health: null, coins: 7 });
    expect(death.progress.counts ?? {}).toEqual({});
    game.addPlayer("b", death.name, { progress: death.progress });
    expect(see(game, "b").health).toBe(see(game, "b").maxHealth);
    expect(game.mapOf("b")).toBe("barracks");
  });
});
