import { describe, it, expect } from "vitest";
import { NO_INPUT, TICK_MS } from "@prymoris/shared";
import { StepBatcher } from "./stepBatcher";

const RIGHT = { ...NO_INPUT, right: true };
const UP = { ...NO_INPUT, up: true };
const step = (seq: number, input = RIGHT) => ({ seq, input });

describe("StepBatcher", () => {
  it("sends the first step right away, and after that at most once per tick", () => {
    const b = new StepBatcher();
    expect(b.add([step(1)], 0)).toEqual([{ type: "steps", seq: 1, keys: [8] }]);
    expect(b.add([step(2)], 17)).toEqual([]);
    expect(b.add([step(3)], 34)).toEqual([]);
    expect(b.add([step(4, UP)], TICK_MS)).toEqual([{ type: "steps", seq: 2, keys: [8, 8, 1] }]);
  });

  it("sends nothing without steps, also when a tick has passed", () => {
    const b = new StepBatcher();
    expect(b.add([], 1000)).toEqual([]);
  });

  it("starts a new message after a skipped number", () => {
    const b = new StepBatcher();
    expect(b.add([step(1, NO_INPUT), step(5), step(6)], 0)).toEqual([
      { type: "steps", seq: 1, keys: [0] },
      { type: "steps", seq: 5, keys: [8, 8] },
    ]);
  });

  it("forgets the steps it has not sent when cleared", () => {
    const b = new StepBatcher();
    b.add([step(1)], 0);
    b.add([step(2)], 10);
    b.clear();
    expect(b.add([step(3)], 100)).toEqual([{ type: "steps", seq: 3, keys: [8] }]);
  });
});
