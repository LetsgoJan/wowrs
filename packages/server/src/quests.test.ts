import { describe, it, expect } from "vitest";
import { JOB_LEAVE_RANGE, MAPS, MAREN_PLACE, isBlocked, TILE_SIZE, VILLAGE_DOORS } from "@wowrs/shared";
import { openMap } from "./testBalls";
import { parseQuests } from "./quests";
import { startDrownedBell } from "./drownedBell";
import { beside, questPlayer, questWorld } from "./testQuest";
import { World } from "./world";

const nearMaren = beside(MAREN_PLACE, 30, 0);

describe("dialogs of quests", () => {
  it("E opens one, the hint is gone while it is open, and E does not start it again", () => {
    const p = questPlayer(questWorld(), nearMaren);
    expect(p.hint()).toBe("Press E to talk");
    p.act();
    expect(p.dialog()!.speaker).toBe("Maren");
    expect(p.hint()).toBeNull();
    p.choose(0);
    const second = p.dialog()!.text;
    p.act();
    expect(p.dialog()!.text).toBe(second);
  });

  it("closes with null, when the player walks away and when it is gone; a wrong answer does nothing", () => {
    const world = questWorld();
    const p = questPlayer(world, nearMaren);
    p.act();
    world.answer("a", 5);
    expect(p.dialog()).not.toBeNull();
    world.answer("a", null);
    expect(p.dialog()).toBeNull();
    p.act();
    questPlayer(world, beside(MAREN_PLACE, 20 + JOB_LEAVE_RANGE + 5, 20));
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
    const p = questPlayer(world, nearMaren, { state: startDrownedBell(() => 0.3) });
    expect(parseQuests(JSON.parse(JSON.stringify(world.progress("a")!.quests)))).toEqual({ drownedBell: p.state() });
    expect(world.snapshot().find((b) => b.id === "a")).not.toHaveProperty("quests");
  });

  it("is left out when it is not right", () => {
    const good = startDrownedBell(() => 0.3);
    for (const bad of [null, 5, {}, { ...good, step: 99 }, { ...good, step: -1 }, { ...good, lock: [0, 1, 2, 2] }, { ...good, doors: [7] }, { ...good, doors: "x" }]) {
      expect(parseQuests({ drownedBell: bad })).toBeUndefined();
    }
    expect(parseQuests(undefined)).toBeUndefined();
  });
});

describe("the places of the quest", () => {
  it("can be stood next to", () => {
    for (const door of VILLAGE_DOORS) {
      const free = [[0, 27], [0, -27], [27, 0], [-27, 0]].some(([dx, dy]) => !isBlocked(MAPS.town, Math.floor((door.x + dx) / TILE_SIZE), Math.floor((door.y + dy) / TILE_SIZE)));
      expect(free).toBe(true);
    }
  });
});
