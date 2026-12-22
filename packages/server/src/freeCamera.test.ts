import { describe, it, expect } from "vitest";
import { allStyles } from "@wowrs/shared";
import { emptyInventory, perElement, worldSize, xpForLevel, type MapId } from "@wowrs/shared";
import { Game } from "./game";
import { GOBLIN, openMap } from "./testBalls";
import { BALL_RADIUS } from "@wowrs/shared";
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
    expect(game.cameraOf("a")).toEqual({ x: 150, y: 150 });
    game.moveCamera("a", 200, 250);
    expect(game.cameraOf("a")).toEqual({ x: 200, y: 250 });
    game.moveCamera("a", -100, 1e9);
    expect(game.cameraOf("a")).toEqual({ x: 0, y: worldSize(openMap(30)).height });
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
});
