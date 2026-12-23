import { describe, expect, it } from "vitest";
import { JOB_IDS } from "./jobs";
import { TUTORIAL_GOAL, tutorialTitle, parseTutorial, tutorialHandedIn, tutorialMade, tutorialTalked, tutorialTasks, type TutorialState } from "./tutorial";

describe("the first steps of a new character", () => {
  it("are to defeat the Wizard and to find him in Driftmoor, before the other tasks", () => {
    expect(tutorialTitle({ newcomer: "trial" })).toBe("Prove yourself");
    expect(tutorialTasks({ newcomer: "trial" }, false)).toEqual([{ id: "trial", text: "Defeat the Wizard", done: false }]);
    // Also for who already talked to a job NPC, or started a quest on the way.
    const road: TutorialState = { newcomer: "road" };
    tutorialTalked(road, "fishing");
    expect(tutorialTasks(road, true).map((t) => [t.text, t.done])).toEqual([["Defeat the Wizard", true], ["Talk to the Wizard in Driftmoor", false]]);
    expect(tutorialTitle({})).toBe("Explore the world");
  });

  it("are saved; anything else is not a step", () => {
    expect(parseTutorial({ newcomer: "road" })).toEqual({ newcomer: "road" });
    expect(parseTutorial({ newcomer: "x" })).toEqual({});
  });
});

describe("tutorial tasks", () => {
  it("start with finding the 7 job NPCs, in the order of the jobs", () => {
    expect(tutorialTasks({}, false).map((t) => t.text)).toEqual([
      "Find the Fisher",
      "Find the Woodcutter",
      "Find the Miner",
      "Find the Smith",
      "Find the Cook",
      "Find the Ice Sawyer",
      "Find the Brewer",
    ]);
    expect(tutorialTasks({}, false).some((t) => t.done)).toBe(false);
  });

  it("nothing counts before the NPC was found", () => {
    const state: TutorialState = {};
    tutorialMade(state, "smelting");
    tutorialHandedIn(state, "smelting", 3);
    expect(state).toEqual({});
  });

  it("go from finding to making, to handing in, to done", () => {
    const state: TutorialState = {};
    tutorialTalked(state, "smelting");
    const smelting = () => tutorialTasks(state, false).find((t) => t.id === "smelting")!;
    expect(smelting()).toEqual({ id: "smelting", text: "Smelt 5 iron bars (0/5)", done: false });
    for (let i = 0; i < TUTORIAL_GOAL + 2; i++) tutorialMade(state, "smelting");
    expect(state.smelting!.made).toBe(TUTORIAL_GOAL);
    expect(smelting()).toEqual({ id: "smelting", text: "Hand in 5 iron bars (0/5)", done: false });
    tutorialHandedIn(state, "smelting", 2);
    expect(smelting().text).toBe("Hand in 5 iron bars (2/5)");
    tutorialHandedIn(state, "smelting", 9);
    expect(smelting()).toEqual({ id: "smelting", text: "Hand in 5 iron bars", done: true });
  });

  it("items handed in while making them count for handing in", () => {
    const state: TutorialState = {};
    tutorialTalked(state, "fishing");
    tutorialHandedIn(state, "fishing", 5);
    expect(tutorialTasks(state, false)[0].text).toBe("Catch 5 fish (0/5)");
    for (let i = 0; i < 5; i++) tutorialMade(state, "fishing");
    expect(tutorialTasks(state, false)[0].done).toBe(true);
  });

  it("talking again changes nothing", () => {
    const state: TutorialState = {};
    tutorialTalked(state, "cooking");
    tutorialMade(state, "cooking");
    tutorialTalked(state, "cooking");
    expect(state.cooking).toEqual({ made: 1, handedIn: 0 });
  });

  it("are read defensively", () => {
    expect(parseTutorial(null)).toEqual({});
    expect(parseTutorial([1])).toEqual({});
    expect(parseTutorial({ fishing: { made: 99, handedIn: -3 }, cooking: "x", nope: { made: 1 }, mining: {} })).toEqual({
      fishing: { made: 5, handedIn: 0 },
      mining: { made: 0, handedIn: 0 },
    });
  });

  it("a player that has a quest has none, also when the 7 are not done", () => {
    expect(tutorialTasks({}, true)).toEqual([]);
    expect(tutorialTasks({ fishing: { made: 2, handedIn: 0 } }, true)).toEqual([]);
  });

  it("once all 7 are done, they make way for starting the first quest; once that is done there are none", () => {
    const state: TutorialState = {};
    for (const job of JOB_IDS.slice(1)) state[job] = { made: 5, handedIn: 5 };
    state.fishing = { made: 5, handedIn: 4 };
    expect(tutorialTasks(state, false)).toHaveLength(7);
    state.fishing.handedIn = 5;
    expect(tutorialTasks(state, false)).toEqual([{ id: "quest", text: "Start your first quest", done: false }]);
    expect(tutorialTasks(state, true)).toEqual([]);
  });
});
