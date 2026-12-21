import { describe, it, expect } from "vitest";
import { JOB_NPCS, SMITHY, SMITHY_MAP, emptyInventory, jobHint, mapWorkObjects, perElement, xpForLevel, type MapId } from "@wowrs/shared";
import { Game } from "./game";
import { openMap } from "./testBalls";

/** The real town and smithy; a small Frelyord. Player "a" (lava, level 10) stands on `place` of `mapId`. */
function gameWithPlayerAt(mapId: MapId, place: { x: number; y: number }) {
  const game = new Game(() => 0, { frelyord: openMap(30) });
  game.addPlayer("a", "Alice", {
    progress: {
      elementXp: perElement(xpForLevel(10)),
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
    expect(game.ownState("a")!.hint).toBe("Press E to enter");
    game.jobKey("a", true);
    expect(game.mapOf("a")).toBe("smithy");
    expect([me(game).x, me(game).y, me(game).vx, me(game).vy]).toEqual([SMITHY.inside.arrive.x, SMITHY.inside.arrive.y, 0, 0]);
  });

  it("E at the door inside goes back into the town, in front of the door", () => {
    const game = gameWithPlayerAt("smithy", SMITHY.inside.arrive);
    expect(game.ownState("a")!.hint).toBe("Press E to leave");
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
