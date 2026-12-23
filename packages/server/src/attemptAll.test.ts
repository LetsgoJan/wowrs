import { describe, it, expect } from "vitest";
import { attemptAll } from "./attemptAll";

describe("doing every step", () => {
  it("goes on after one that fails, and logs it", () => {
    const done: string[] = [];
    const log: string[] = [];
    const fail = () => {
      throw new Error("broken");
    };
    attemptAll([() => done.push("a"), fail, () => done.push("b")], (line) => log.push(line));
    expect(done).toEqual(["a", "b"]);
    expect(log).toEqual(["failed while stopping: Error: broken"]);
  });
});
