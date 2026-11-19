import { describe, it, expect } from "vitest";
import { TICK_MS } from "./index";

describe("shared", () => {
  it("heeft een tick van 600ms", () => {
    expect(TICK_MS).toBe(600);
  });
});