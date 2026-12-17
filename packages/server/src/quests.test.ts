import { describe, it, expect } from "vitest";
import { ALDOUS, ALDOUS_CAPE_SPOT, JOB_LEAVE_RANGE } from "@wowrs/shared";
import { openMap } from "./testBalls";
import { parseQuests } from "./quests";
import { STEP, startFortyPaces } from "./fortyPacesState";
import { parseProgress } from "./progress";
import { beside, questPlayer, questWorld } from "./testQuest";
import { World } from "./world";

const nearAldous = beside(ALDOUS_CAPE_SPOT, 30, 0);

describe("dialogs of quests", () => {
  it("E opens one, the hint is gone while it is open, and E does not start it again", () => {
    const p = questPlayer(questWorld(), nearAldous);
    expect(p.hint()).toBe("Press E to talk");
    p.act();
    expect(p.dialog()!.speaker).toBe(ALDOUS);
    expect(p.hint()).toBeNull();
    p.choose(0);
    const second = p.dialog()!.text;
    p.act();
    expect(p.dialog()!.text).toBe(second);
  });

  it("closes with null, when the player walks away and when it is gone; a wrong answer does nothing", () => {
    const world = questWorld();
    const p = questPlayer(world, nearAldous);
    p.act();
    world.answer("a", 5);
    expect(p.dialog()).not.toBeNull();
    world.answer("a", null);
    expect(p.dialog()).toBeNull();
    p.act();
    questPlayer(world, beside(ALDOUS_CAPE_SPOT, 20 + JOB_LEAVE_RANGE + 5, 20));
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
    const p = questPlayer(world, nearAldous, { state: startFortyPaces() });
    expect(parseQuests(JSON.parse(JSON.stringify(world.progress("a")!.quests)))).toEqual({ fortyPaces: p.state() });
    expect(world.snapshot().find((b) => b.id === "a")).not.toHaveProperty("quests");
  });

  it("a quest that is no longer in the game is forgotten, with its items; the shell stays", () => {
    const saved = parseProgress(JSON.stringify({ quests: { drownedBell: { version: 3, step: 9, ending: "mercy" } }, inventory: ["fish", "drownedBell", "bellClapper", "driftmoorShell"] }), "fire");
    expect(saved.quests).toBeUndefined();
    expect(saved.inventory.filter(Boolean)).toEqual(["fish", "driftmoorShell"]);
  });

  it("the letters and the crate only stay with a player that brings them somewhere", () => {
    const load = (step: number, item = "salvage") => parseProgress(JSON.stringify({ quests: { fortyPaces: { ...startFortyPaces(), step } }, inventory: [item] }), "fire").inventory[0];
    const inBank = (step: number) => parseProgress(JSON.stringify({ quests: { fortyPaces: { ...startFortyPaces(), step } }, bank: ["salvage", "fish"] }), "fire").bank!.slice(0, 2);
    expect([inBank(STEP.haul), inBank(STEP.confession)]).toEqual([["salvage", "fish"], [null, "fish"]]);
    expect([load(STEP.haul), load(STEP.wreck), load(STEP.confession)]).toEqual(["salvage", null, null]);
    expect([load(STEP.letter, "gullLetter"), load(STEP.search, "gullLetter"), load(STEP.maud, "gullLetter")]).toEqual(["gullLetter", null, null]);
    const twelfth = (changes: object) =>
      parseProgress(JSON.stringify({ quests: { fortyPaces: { ...startFortyPaces(), step: STEP.confession, ...changes } }, inventory: ["twelfthLetter"] }), "fire").inventory[0];
    expect([twelfth({ twelfth: true }), twelfth({}), twelfth({ twelfth: true, laid: true })]).toEqual(["twelfthLetter", null, null]);
  });
});
