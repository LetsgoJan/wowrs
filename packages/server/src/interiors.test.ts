import { describe, it, expect } from "vitest";
import { allStyles } from "@prymoris/shared";
import { BALL_RADIUS, MOVE_STEP_MS, NO_INPUT, TICK_MS, BANKER, BANKER_PLACE, TILE_SIZE, INTERIOR_IDS, INTERIORS, JOB_NPCS, KITCHEN_MAP, SMITHY, SMITHY_MAP, emptyInventory, jobHint, mapWorkObjects, perElement, xpForLevel, type MapId } from "@prymoris/shared";
import { Game } from "./game";
import { openMap } from "./testBalls";

/** The real town and insides of houses; a small Frelyord. Player "a" (lava, level 10) stands on `place` of `mapId`. */
function gameWithPlayerAt(mapId: MapId, place: { x: number; y: number }) {
  const game = new Game(() => 0, { frelyord: openMap(30) });
  game.addPlayer("a", "Alice", {
    progress: {
      styleXp: allStyles(perElement(xpForLevel(10))),
      unlockedSpells: ["lava"],
      element: "lava",
      mapId,
      position: place,
      health: null,
      coins: 0,
      inventory: emptyInventory(),
      teleportUnlocked: false,
      scrollBought: false,
    },
  });
  return game;
}

const me = (game: Game) => game.worlds[game.mapOf("a")!].snapshot().find((b) => b.id === "a")!;

describe("the door of the smithy", () => {
  it("E at the door in the town goes into the smithy, just inside the door", () => {
    const game = gameWithPlayerAt("town", SMITHY.outside.arrive);
    expect(game.ownState("a")!.hint).toBe("Press {action} to enter");
    game.jobKey("a", true);
    expect(game.mapOf("a")).toBe("smithy");
    expect([me(game).x, me(game).y, me(game).vx, me(game).vy]).toEqual([SMITHY.inside.arrive.x, SMITHY.inside.arrive.y, 0, 0]);
  });

  it("E at the door inside goes back into the town, in front of the door", () => {
    const game = gameWithPlayerAt("smithy", SMITHY.inside.arrive);
    expect(game.ownState("a")!.hint).toBe("Press {action} to leave");
    game.jobKey("a", true);
    expect(game.mapOf("a")).toBe("town");
    expect([me(game).x, me(game).y]).toEqual([SMITHY.outside.arrive.x, SMITHY.outside.arrive.y]);
  });

  it("further from the door E does nothing there", () => {
    const game = gameWithPlayerAt("town", { x: SMITHY.outside.arrive.x - 60, y: SMITHY.outside.arrive.y });
    expect(game.ownState("a")!.hint).toBeNull();
    game.jobKey("a", true);
    expect(game.mapOf("a")).toBe("town");
  });
});

describe("inside the smithy", () => {
  it("the smith is there, and E at the furnace is the smelting job", () => {
    const furnace = mapWorkObjects(SMITHY_MAP).find((o) => o.type === "furnace")!;
    const game = gameWithPlayerAt("smithy", { x: furnace.x + 30, y: furnace.y });
    expect(game.worlds.smithy.snapshot().some((b) => b.name === JOB_NPCS.smelting.name)).toBe(true);
    expect(game.worlds.town.snapshot().some((b) => b.name === JOB_NPCS.smelting.name)).toBe(false);
    expect(game.ownState("a")!.hint).toBe(jobHint("smelting"));
  });

  it("a player that leaves the game inside comes back inside", () => {
    const game = gameWithPlayerAt("smithy", SMITHY.inside.arrive);
    expect(game.progress("a")!.mapId).toBe("smithy");
  });
});

describe("the doors of the kitchen and the bank", () => {
  for (const id of INTERIOR_IDS) {
    it(`E at the door of the ${id} goes in, and E at the door inside goes out again`, () => {
      const { outside, inside } = INTERIORS[id];
      const game = gameWithPlayerAt("town", outside.arrive);
      expect(game.ownState("a")!.hint).toBe("Press {action} to enter");
      game.jobKey("a", true);
      game.jobKey("a", false);
      expect(game.mapOf("a")).toBe(id);
      expect([me(game).x, me(game).y]).toEqual([inside.arrive.x, inside.arrive.y]);
      expect(game.ownState("a")!.hint).toBe("Press {action} to leave");
      game.jobKey("a", true);
      expect(game.mapOf("a")).toBe("town");
      expect([me(game).x, me(game).y]).toEqual([outside.arrive.x, outside.arrive.y]);
    });
  }
});

describe("inside the kitchen", () => {
  it("the cook is there, and E at the fireplace is the cooking job", () => {
    const fireplace = mapWorkObjects(KITCHEN_MAP).find((o) => o.type === "fireplace")!;
    const game = gameWithPlayerAt("kitchen", { x: fireplace.x + 30, y: fireplace.y });
    expect(game.worlds.kitchen.snapshot().some((b) => b.name === JOB_NPCS.cooking.name)).toBe(true);
    expect(game.worlds.town.snapshot().some((b) => b.name === JOB_NPCS.cooking.name)).toBe(false);
    expect(game.ownState("a")!.hint).toBe(jobHint("cooking"));
  });
});

describe("inside the bank", () => {
  it("the Banker is there, and no more in the town", () => {
    const game = gameWithPlayerAt("bank", INTERIORS.bank.inside.arrive);
    expect(game.worlds.bank.snapshot().some((b) => b.name === BANKER)).toBe(true);
    expect(game.worlds.town.snapshot().some((b) => b.name === BANKER)).toBe(false);
  });
});

describe("the counter of the bank", () => {
  it("a player in front of it can talk to the Banker behind it, and cannot walk through it", () => {
    const front = { x: BANKER_PLACE.x, y: BANKER_PLACE.y - 45 };
    const game = gameWithPlayerAt("bank", front);
    expect(game.ownState("a")!.hint).toBe("Press {action} to talk");
    // Walking down for a second stops against the counter.
    const perTick = Math.round(TICK_MS / MOVE_STEP_MS);
    for (let tick = 0; tick < 20; tick++) {
      for (let i = 1; i <= perTick; i++) game.setInput("a", { ...NO_INPUT, down: true }, tick * perTick + i);
      game.tick(TICK_MS);
    }
    expect(me(game).y).toBeLessThanOrEqual(8 * TILE_SIZE - BALL_RADIUS + 0.01);
  });
});
