import { describe, expect, it } from "vitest";
import type { DoneGoal } from "@prymoris/shared";
import { GOAL_POPUP_MS, GoalQueue } from "./goalPopups";

const goal = (id: string): DoneGoal => ({ id, branch: "Explorer", title: id, text: "", icon: "pic:map" });

describe("the popups of reached goals", () => {
  it("show every goal, two at a time, in the order they were reached", () => {
    const queue = new GoalQueue();
    const ids = (now: number) => queue.visible(now).map((g) => g.id);
    expect(ids(0)).toEqual([]);
    queue.add([goal("a"), goal("b"), goal("c")]);
    expect(ids(1000)).toEqual(["a", "b"]);
    expect(ids(1000 + GOAL_POPUP_MS - 1)).toEqual(["a", "b"]);
    expect(ids(1000 + GOAL_POPUP_MS)).toEqual(["c"]);
    queue.add([goal("d")]);
    expect(ids(1500 + GOAL_POPUP_MS)).toEqual(["c", "d"]);
    queue.clear();
    expect(ids(1500 + GOAL_POPUP_MS)).toEqual([]);
  });
});
