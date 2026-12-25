import { describe, it, expect } from "vitest";
import type { WorkObject } from "@prymoris/shared";
import { workObjectLook } from "./workObjectSprites";

const tree: WorkObject = { type: "choppableTree", job: "woodcutting", x: 10, y: 20, radius: 14, blocking: true };
const rock: WorkObject = { type: "oreRock", job: "mining", x: 50, y: 60, radius: 16, blocking: true };

describe("how a work object looks now", () => {
  it("a felled tree is a stump; an ore rock has its crack, or none while it is empty", () => {
    const work = { bubbles: [], stumps: [{ x: 10, y: 20 }], rocks: [{ x: 50, y: 60, crack: 2 as const }] };
    expect(workObjectLook(tree, work)).toEqual({ felled: true });
    expect(workObjectLook(rock, work)).toEqual({ crack: 2 });
    expect(workObjectLook(rock, { ...work, rocks: [{ x: 50, y: 60, crack: null }] })).toEqual({ crack: null });
    expect(workObjectLook(tree, null)).toEqual({});
  });
});
