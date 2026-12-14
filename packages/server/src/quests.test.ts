import { describe, it, expect } from "vitest";
import { JOB_LEAVE_RANGE, MAPS, BESS_PLACE, CABIN_DOOR, MAREN_DOOR, isBlocked, TILE_SIZE } from "@wowrs/shared";
import { openMap } from "./testBalls";
import { parseQuests } from "./quests";
import { STEP, startDrownedBell } from "./drownedBellState";
import { parseProgress } from "./progress";
import { beside, questPlayer, questWorld } from "./testQuest";
import { World } from "./world";

const nearBess = beside(BESS_PLACE, 30, 0);

describe("dialogs of quests", () => {
  it("E opens one, the hint is gone while it is open, and E does not start it again", () => {
    const p = questPlayer(questWorld(), nearBess);
    expect(p.hint()).toBe("Press E to talk");
    p.act();
    expect(p.dialog()!.speaker).toBe("Bess");
    expect(p.hint()).toBeNull();
    p.choose(0);
    const second = p.dialog()!.text;
    p.act();
    expect(p.dialog()!.text).toBe(second);
  });

  it("closes with null, when the player walks away and when it is gone; a wrong answer does nothing", () => {
    const world = questWorld();
    const p = questPlayer(world, nearBess);
    p.act();
    world.answer("a", 5);
    expect(p.dialog()).not.toBeNull();
    world.answer("a", null);
    expect(p.dialog()).toBeNull();
    p.act();
    questPlayer(world, beside(BESS_PLACE, 20 + JOB_LEAVE_RANGE + 5, 20));
    world.tick(50);
    expect(p.dialog()).toBeNull();
  });

  it("there are no quests on other maps", () => {
    const world = new World(Math.random, openMap(20));
    world.spawnQuestNpcs();
    expect(world.snapshot()).toEqual([]);
  });
});

describe("the state of a quest", () => {
  it("is saved with the character, and not sent to others", () => {
    const world = questWorld();
    const p = questPlayer(world, nearBess, { state: startDrownedBell(() => 0.3) });
    expect(parseQuests(JSON.parse(JSON.stringify(world.progress("a")!.quests)))).toEqual({ drownedBell: p.state() });
    expect(world.snapshot().find((b) => b.id === "a")).not.toHaveProperty("quests");
  });

  it("is left out when it is not right", () => {
    const good = startDrownedBell(() => 0.3);
    for (const bad of [null, 5, {}, { ...good, step: 99 }, { ...good, step: -1 }, { ...good, lock: [0, 1, 2, 2] }, { ...good, clues: [7] }, { ...good, clues: "x" }, { ...good, cove: 3 }, { ...good, ale: 1000 }, { ...good, version: 4 }, { ...good, ending: "mercy" }]) {
      expect(parseQuests({ drownedBell: bad })).toBeUndefined();
    }
    expect(parseQuests(undefined)).toBeUndefined();
  });
});

describe("a quest saved before its story changed", () => {
  const { version: _, clues: __, ...old } = { ...startDrownedBell(() => 0.3), step: 5 };

  it("begins again when it was not done, and its items are gone", () => {
    expect(parseQuests({ drownedBell: old })).toBeUndefined();
    expect(parseQuests({ drownedBell: { ...old, version: 2, ending: null } })).toBeUndefined();
    const saved = parseProgress(JSON.stringify({ quests: { drownedBell: old }, inventory: ["fish", "clapperPiece", "drownedBell", "bellClapper", "driftmoorShell"] }), "fire");
    expect(saved.quests).toBeUndefined();
    expect(saved.inventory.filter(Boolean)).toEqual(["fish", "driftmoorShell"]);
  });

  it("stays done when it was done, and the bell hangs", () => {
    for (const [version, before, now] of [[undefined, "truth", "justice"], [undefined, "secret", "mercy"], [2, "justice", "justice"], [2, "mercy", "mercy"]]) {
      expect(parseQuests({ drownedBell: { ...old, version, step: 9, hung: true, ending: before } })!.drownedBell).toMatchObject({ step: STEP.done, hung: true, ending: now });
    }
  });

  it("the items stay with a player that has the quest", () => {
    const saved = parseProgress(JSON.stringify({ quests: { drownedBell: startDrownedBell(() => 0.3) }, inventory: ["bellPiece"] }), "fire");
    expect(saved.inventory[0]).toBe("bellPiece");
  });
});

describe("the places of the quest", () => {
  it("can be stood next to", () => {
    for (const door of [MAREN_DOOR, CABIN_DOOR]) {
      const free = [[0, 27], [0, -27], [27, 0], [-27, 0]].some(([dx, dy]) => !isBlocked(MAPS.town, Math.floor((door.x + dx) / TILE_SIZE), Math.floor((door.y + dy) / TILE_SIZE)));
      expect(free).toBe(true);
    }
  });
});
