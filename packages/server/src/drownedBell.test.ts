import { describe, it, expect } from "vitest";
import { CORVIN_PLACE, MAREN_PLACE, VILLAGE_DOORS } from "@wowrs/shared";
import { STEP, startDrownedBell } from "./drownedBell";
import { beside, questPlayer, questWorld } from "./testQuest";

const nearMaren = beside(MAREN_PLACE, 30, 0);
/** In front of each door, where a player can stand. */
const FRONTS = [beside(VILLAGE_DOORS[0], 15, 22), beside(VILLAGE_DOORS[1], 0, 25), beside(VILLAGE_DOORS[2], 25, 0), beside(VILLAGE_DOORS[3], 0, -25), beside(VILLAGE_DOORS[4], 0, -25)];

describe("The Drowned Bell: a light in the window", () => {
  it("starts when the player says yes to Maren, and not before", () => {
    const p = questPlayer(questWorld(), nearMaren);
    p.act();
    p.read();
    p.choose("Not now");
    expect([p.dialog(), p.state(), p.view()]).toEqual([null, undefined, undefined]);
    p.act();
    p.read();
    p.choose("I will find your bell");
    expect(p.state()!.step).toBe(STEP.doors);
    expect(p.view()).toMatchObject({ title: "The Drowned Bell", step: 2, stepTitle: "Five Doors", finished: ["A Light in the Window"], done: false });
  });
});

describe("The Drowned Bell: five doors", () => {
  it("doors do nothing without the quest", () => {
    expect(questPlayer(questWorld(), FRONTS[0]).hint()).toBeNull();
  });

  it("every door is ticked off, three have a page for the quest log, and the fifth ends the step", () => {
    const world = questWorld();
    let p = questPlayer(world, FRONTS[0], { state: startDrownedBell(() => 0.3) });
    FRONTS.forEach((front, i) => {
      expect(p.state()!.step).toBe(STEP.doors);
      p = questPlayer(world, front);
      expect(p.hint()).toBe("Press E to knock");
      p.act();
      p.read();
      expect(p.state()!.doors).toHaveLength(i + 1);
    });
    expect(p.view()!.clues).toHaveLength(3);
    expect(p.state()!.step).toBe(STEP.corvin);
  });

  it("knocking twice on a door counts once", () => {
    const p = questPlayer(questWorld(), FRONTS[1], { state: startDrownedBell(() => 0.3) });
    for (let i = 0; i < 2; i++) {
      p.act();
      p.read();
    }
    expect(p.state()!.doors).toEqual([1]);
  });

  it("Corvin does not listen yet", () => {
    const p = questPlayer(questWorld(), beside(CORVIN_PLACE, 30, 0), { state: startDrownedBell(() => 0.3) });
    p.act();
    expect(p.dialog()!.text).toContain("does not seem to hear you");
  });
});
