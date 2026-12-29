import { describe, expect, it } from "vitest";
import { TUTORIAL_GOAL, parseTutorial, tutorialHandedIn, tutorialMade, tutorialTalked, tutorialTasks, type TutorialState } from "./tutorial";

describe("the first steps of a new character", () => {
  it("are to defeat the Wizard and to find him in Driftmoor", () => {
    expect(tutorialTasks({ newcomer: "trial" })).toEqual([{ id: "trial", text: "Defeat the Wizard", done: false }]);
    // Also for who already talked to a job NPC on the way.
    const road: TutorialState = { newcomer: "road" };
    tutorialTalked(road, "fishing");
    expect(tutorialTasks(road).map((t) => [t.text, t.done])).toEqual([["Defeat the Wizard", true], ["Talk to the Wizard in Driftmoor", false]]);
  });

  it("are the whole tutorial: after them there are no tasks", () => {
    expect(tutorialTasks({})).toEqual([]);
    expect(tutorialTasks({ fishing: { made: 2, handedIn: 0 } })).toEqual([]);
  });

  it("are saved; anything else is not a step", () => {
    expect(parseTutorial({ newcomer: "road" })).toEqual({ newcomer: "road" });
    expect(parseTutorial({ newcomer: "x" })).toEqual({});
  });
});

describe("what is kept per job", () => {
  it("nothing counts before the NPC was found", () => {
    const state: TutorialState = {};
    tutorialMade(state, "smelting");
    tutorialHandedIn(state, "smelting", 3);
    expect(state).toEqual({});
  });

  it("what is made and handed in counts up to the goal, in any order", () => {
    const state: TutorialState = {};
    tutorialTalked(state, "smelting");
    tutorialHandedIn(state, "smelting", 2);
    for (let i = 0; i < TUTORIAL_GOAL + 2; i++) tutorialMade(state, "smelting");
    expect(state.smelting).toEqual({ made: TUTORIAL_GOAL, handedIn: 2 });
    tutorialHandedIn(state, "smelting", 9);
    expect(state.smelting).toEqual({ made: TUTORIAL_GOAL, handedIn: TUTORIAL_GOAL });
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
});
