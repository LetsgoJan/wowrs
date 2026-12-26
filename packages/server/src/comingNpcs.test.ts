import { describe, expect, it } from "vitest";
import { COMING_NPC_TYPES, NPC_TYPES, type CalledNpcType } from "@prymoris/shared";
import { bestFight, levelNeeded, skilledFight } from "./testFights";

/**
 * The balance of the NPCs that come with the bigger map, against a player who plays well (see testFights.ts): the older
 * NPCs of the middle of the game are slow, and hardly touch a player who keeps walking away.
 */
const MID = COMING_NPC_TYPES.filter((t) => t.stats.level! < 60);
const MID_LATE = COMING_NPC_TYPES.filter((t) => t.stats.level! >= 60 && t.stats.level! < 75);
const LATE = COMING_NPC_TYPES.filter((t) => t.stats.level! >= 79 && t.stats.level! < 90);
const TOP = COMING_NPC_TYPES.filter((t) => t.stats.level! >= 90);
const npcType = (name: string): CalledNpcType => NPC_TYPES.find((t) => t.name === name)!;

describe("a player who plays well", () => {
  it("is never touched by a slow golem, but cannot get away from a Shark", () => {
    expect(skilledFight(npcType("Stone Golem"), 54, "kite", "magic")).toMatchObject({ won: true, lost: 0 });
    expect(skilledFight(npcType("Shark"), 56, "kite", "magic").lost).toBeGreaterThan(0.25);
  });
});

describe("the new NPCs for the middle of the game", () => {
  it("are one of every element", () => {
    expect(MID.map((t) => t.element).sort()).toEqual(["air", "earth", "fire", "ice", "lava", "nature", "water"]);
  });

  it.each(MID)("$name: a real fight at its own level, also for who kites it", (type) => {
    const { won, lost } = bestFight(type, type.stats.level!);
    expect(won).toBe(true);
    expect(lost).toBeGreaterThan(0.4);
    expect(lost).toBeLessThan(0.8);
  });

  it.each(MID)("$name: as hard as a Shark, give or take a few levels", (type) => {
    expect(Math.abs(levelNeeded(type) - levelNeeded(npcType("Shark")))).toBeLessThanOrEqual(7);
  });
});

describe("the new NPCs for strong players", () => {
  it("are one of every element", () => {
    expect(MID_LATE.map((t) => t.element).sort()).toEqual(["air", "earth", "fire", "ice", "lava", "nature", "water"]);
  });

  it.each(MID_LATE)("$name: a hard fight at its own level, that the player just wins", (type) => {
    const { won, lost } = bestFight(type, type.stats.level!);
    expect(won).toBe(true);
    expect(lost).toBeGreaterThan(0.55);
    expect(lost).toBeLessThan(0.92);
  });

  it.each(MID_LATE)("$name: needs a higher level than any NPC of the middle of the game", (type) => {
    expect(bestFight(type, 50).won).toBe(false);
    expect(levelNeeded(type)).toBeGreaterThan(Math.max(...MID.map(levelNeeded)));
  });
});

describe("the new NPCs for the end of the game", () => {
  it("are one of every element, and one stronger one", () => {
    const elements = ["air", "earth", "fire", "ice", "lava", "nature", "water"];
    expect([LATE, TOP].map((types) => types.map((t) => t.element).sort())).toEqual([elements, elements]);
  });

  it.each([...LATE, ...TOP])("$name: a hard fight at its own level, that the player just wins", (type) => {
    const { won, lost } = bestFight(type, type.stats.level!);
    expect(won).toBe(true);
    expect(lost).toBeGreaterThan(0.6);
    expect(lost).toBeLessThan(0.95);
  });

  it.each(LATE)("$name: too strong at level 68, where the NPCs before it can be defeated", (type) => {
    expect(bestFight(type, 68).won).toBe(false);
  });

  it.each(TOP)("$name: too strong at level 80, and still dangerous at level 99", (type) => {
    expect(bestFight(type, 80).won).toBe(false);
    expect(bestFight(type, 99).lost).toBeGreaterThan(0.5);
  });
});
