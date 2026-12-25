import { describe, it, expect } from "vitest";
import { allStyles } from "@prymoris/shared";
import { TOWN_MAP, emptyInventory, perElement, playerSpawnPoint, worldSize, xpForLevel, type MapId } from "@prymoris/shared";
import { BATTLE_OVER_NOTICE, Game } from "./game";
import { GOBLIN, openMap } from "./testBalls";
import { BALL_RADIUS } from "@prymoris/shared";
import { CENTER, FULL, hp, pos, walking, worldWithEarthPlayer, worldWithPlayerInCenter } from "./testWorld";

describe("World: a developer with its free camera on", () => {
  function withGoblinNear(watching: boolean) {
    const world = worldWithEarthPlayer();
    if (watching) world.setWatching("a", true);
    walking(world);
    const goblin = world.spawnNpcAt(GOBLIN, CENTER + BALL_RADIUS + GOBLIN.radius, CENTER);
    for (let i = 0; i < 4; i++) world.tick(50);
    return { world, goblin };
  }

  it("is not chased, fought or hurt", () => {
    const { world, goblin } = withGoblinNear(true);
    expect(hp(world)).toBe(FULL);
    expect(pos(world, goblin)).toEqual({ x: CENTER + BALL_RADIUS + GOBLIN.radius, y: CENTER });
    world.damage("a", 50);
    expect(hp(world)).toBe(FULL);
  });

  it("is like any other player again when it is off", () => {
    expect(hp(withGoblinNear(false).world)).toBeLessThan(FULL);
    const { world } = withGoblinNear(true);
    world.setWatching("a", false);
    world.damage("a", 50);
    expect(hp(world)).toBe(FULL - 50);
  });

  it("does not show the others that it watches", () => {
    const world = worldWithPlayerInCenter();
    world.setWatching("a", true);
    expect(world.snapshot()[0]).not.toHaveProperty("watching");
  });
});

describe("Game: free cameras", () => {
  function gameWithAlice() {
    const game = new Game(() => 0, { frelyord: openMap(30) });
    const mapId: MapId = "frelyord";
    game.addPlayer("a", "Alice", {
      progress: { styleXp: allStyles(perElement(xpForLevel(1))), unlockedSpells: [], element: "fire", mapId, position: { x: 150, y: 150 }, health: null, coins: 0, inventory: emptyInventory(), teleportUnlocked: false, scrollBought: false },
    });
    return game;
  }

  it("starts at the own ball, moves, but not off the map", () => {
    const game = gameWithAlice();
    expect(game.cameraOf("a")).toBeNull();
    expect(game.setFreeCamera("a", true)).toBe(true);
    expect(game.cameraOf("a")).toEqual({ mapId: "frelyord", x: 150, y: 150 });
    game.moveCamera("a", 200, 250);
    expect(game.cameraOf("a")).toEqual({ mapId: "frelyord", x: 200, y: 250 });
    game.moveCamera("a", -100, 1e9);
    expect(game.cameraOf("a")).toEqual({ mapId: "frelyord", x: 0, y: worldSize(openMap(30)).height });
    expect(game.setFreeCamera("a", false)).toBe(false);
    expect(game.cameraOf("a")).toBeNull();
  });

  it("makes the own ball untouchable while it is on", () => {
    const game = gameWithAlice();
    game.setFreeCamera("a", true);
    game.worlds.frelyord.damage("a", 50);
    game.setFreeCamera("a", false);
    game.worlds.frelyord.damage("a", 50);
    expect(game.worlds.frelyord.snapshot().find((b) => b.id === "a")!.health).toBe(game.worlds.frelyord.snapshot().find((b) => b.id === "a")!.maxHealth - 50);
  });

  it("turns off by itself when the player is no longer on its map", () => {
    const game = gameWithAlice();
    game.setFreeCamera("a", true);
    expect(game.endLostCameras()).toEqual([]);
    game.removePlayer("a");
    expect(game.endLostCameras()).toEqual(["a"]);
    expect(game.cameraOf("a")).toBeNull();
  });

  it("cannot start for a player that is not in the game", () => {
    expect(gameWithAlice().setFreeCamera("b", true)).toBe(false);
  });

  it("watches another map from its player spawn, while the own ball stays untouchable where it is", () => {
    const game = gameWithAlice();
    expect(game.setFreeCamera("a", true, { mapId: "town" })).toBe(true);
    expect(game.cameraOf("a")).toEqual({ mapId: "town", ...playerSpawnPoint(TOWN_MAP) });
    game.moveCamera("a", 1e9, 0);
    expect(game.cameraOf("a")).toMatchObject({ x: worldSize(TOWN_MAP).width, y: 0 });
    game.damage("a", 50);
    const alice = game.worlds.frelyord.player("a")!;
    expect(alice).toMatchObject({ x: 150, y: 150, health: alice.maxHealth });
    expect(game.endLostCameras()).toEqual([]);
    game.setFreeCamera("a", true);
    expect(game.cameraOf("a")).toEqual({ mapId: "frelyord", x: 150, y: 150 });
  });

  /** Bob, a new character, fights the Wizard of the starting zone in private. */
  function withBattle() {
    const game = gameWithAlice();
    game.addPlayer("b", "Bob", { newcomer: true });
    game.worldOf("b")!.startCrossing("b");
    for (let i = 0; i < 200 && game.watchableBattles().length === 0; i++) game.tick(50);
    return game;
  }

  it("watches a private battle from its player, who does not notice it", () => {
    const game = withBattle();
    expect(game.watchableBattles()).toEqual([{ id: "b", name: "Bob", kind: "trial" }]);
    expect(game.setFreeCamera("a", true, { battle: "b" })).toBe(true);
    const { x, y } = game.worldOf("b")!.player("b")!;
    expect(game.cameraOf("a")).toEqual({ mapId: "town", private: "trial", x, y });
    expect(game.battleWatchedBy("a")).toBe("b");
    expect(game.worldOf("b")!.hasBall("a")).toBe(false);
    expect(game.hiddenFrom("a")).toEqual(game.hiddenFrom("b"));
    expect(game.endLostCameras()).toEqual([]);
  });

  it("turns off when the battle it watches is over", () => {
    const game = withBattle();
    game.setFreeCamera("a", true, { battle: "b" });
    game.removePlayer("b");
    expect(game.endLostCameras()).toEqual(["a"]);
    game.damage("a", 50);
    const alice = game.worlds.frelyord.player("a")!;
    expect(alice.health).toBe(alice.maxHealth - 50);
  });

  it("does not turn on for a battle that is over, and stays what it was when it was on", () => {
    const game = gameWithAlice();
    expect(game.setFreeCamera("a", true, { battle: "b" })).toBe(false);
    expect(game.ownState("a")!.events).toContainEqual({ type: "notice", text: BATTLE_OVER_NOTICE });
    game.setFreeCamera("a", true, { mapId: "town" });
    expect(game.setFreeCamera("a", true, { battle: "b" })).toBe(true);
    expect(game.cameraOf("a")?.mapId).toBe("town");
  });

  it("cannot watch from inside an own private battle", () => {
    const game = withBattle();
    expect(game.setFreeCamera("b", true, { mapId: "frelyord" })).toBe(false);
  });
});
