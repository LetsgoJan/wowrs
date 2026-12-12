import { describe, it, expect } from "vitest";
import { sawnPoints } from "./iceSawing";

describe("ice sawing", () => {
  it("the sawn part runs from the start to how far it is sawn", () => {
    const line = [{ x: 0, y: 0 }, { x: 80, y: 0 }, { x: 80, y: 80 }];
    expect(sawnPoints(line, 40)).toEqual([{ x: 0, y: 0 }, { x: 40, y: 0 }]);
    expect(sawnPoints(line, 100)).toEqual([{ x: 0, y: 0 }, { x: 80, y: 0 }, { x: 80, y: 20 }]);
  });
});
