import { describe, it, expect } from "vitest";
import { meleeOnly } from "@prymoris/shared";
import { NO_INPUT, RECALL_MS, emptyInventory, tileCenter } from "@prymoris/shared";
import { Game } from "./game";
import { handleMessage } from "./handleMessage";
import { openMap } from "./testBalls";
import { holdKeys } from "./testKeys";

const SPAWN = tileCenter(25);
const FAR = { x: tileCenter(5), y: tileCenter(5) };

/** A player far from the player spawn, on one of two maps of open ground. */
function setup(mapId: "frelyord" | "town" = "frelyord") {
  const game = new Game(() => 0, { frelyord: openMap(50), town: openMap(50) });
  game.addPlayer("a", "Alice", {
    progress: {
      styleXp: meleeOnly({ earth: 0, fire: 0, ice: 0, lava: 0, nature: 0, air: 0, water: 0 }),
      unlockedSpells: [],
      element: "fire",
      mapId,
      position: FAR,
      health: null,
      coins: 7,
      inventory: emptyInventory(),
      teleportUnlocked: false,
      scrollBought: false,
    },
  });
  const me = () => game.worldOf("a")!.snapshot().find((b) => b.id === "a")!;
  const run = (ms: number) => {
    for (let t = 0; t < ms; t += 50) game.tick(50);
  };
  return { game, me, run, recall: () => handleMessage(game, "a", { type: "recall" }, { debug: false }) };
}

describe("recall", () => {
  it("brings a player to the spawn of the starter town after 3 seconds, without a teleport scroll", () => {
    const { game, me, run, recall } = setup();
    expect(me().recall).toBeUndefined();
    recall();
    run(RECALL_MS / 2);
    expect(me().recall).toBeCloseTo(0.5);
    run(RECALL_MS / 2 - 50);
    expect(game.mapOf("a")).toBe("frelyord");
    run(50);
    expect(game.mapOf("a")).toBe("town");
    expect(me()).toMatchObject({ x: SPAWN, y: SPAWN, vx: 0, vy: 0 });
    expect(me().recall).toBeUndefined();
    expect(game.possessions("a")!.coins).toBe(7);
  });

  it("also works in the town itself, and again right away (no cooldown)", () => {
    const { game, me, run, recall } = setup("town");
    recall();
    run(RECALL_MS);
    expect(game.mapOf("a")).toBe("town");
    expect(me()).toMatchObject({ x: SPAWN, y: SPAWN });
    recall();
    run(50);
    expect(me().recall).toBeGreaterThan(0);
  });

  it("stops when the player walks", () => {
    const { game, me, run, recall } = setup();
    recall();
    run(1000);
    holdKeys(game, "a", { ...NO_INPUT, right: true });
    game.tick(50);
    expect(me().recall).toBeUndefined();
    holdKeys(game, "a", NO_INPUT);
    run(RECALL_MS);
    expect(game.mapOf("a")).toBe("frelyord");
  });

  it("does not stop by steps from before it started, or by steps without keys", () => {
    const { game, me, recall } = setup();
    game.setInput("a", { ...NO_INPUT, right: true }, 1);
    recall();
    game.setInput("a", NO_INPUT, 2);
    game.tick(50);
    expect(me().recall).toBeGreaterThan(0);
    game.setInput("a", { ...NO_INPUT, right: true }, 3);
    game.tick(50);
    expect(me().recall).toBeUndefined();
  });

  it("stops when the player takes damage", () => {
    const { game, me, run, recall } = setup();
    recall();
    run(1000);
    game.damage("a", 1);
    expect(me().recall).toBeUndefined();
    run(RECALL_MS);
    expect(game.mapOf("a")).toBe("frelyord");
  });

  it("pressing the key again during a recall does not start it over", () => {
    const { game, run, recall } = setup();
    recall();
    run(2000);
    recall();
    run(1000);
    expect(game.mapOf("a")).toBe("town");
  });
});
