import { BONE_KINDS } from "@prymoris/shared";
import { describe, expect, it } from "vitest";
import { complete, firstChoice, fromText, keepChoice, leftFor, resultText } from "./bonePit";

const BANK = { ram: { 1: 1 }, hooves: { 6: 1, 24: 2 }, club: { 4: 1, 19: 1 } };

describe("the window of the Bone Pit", () => {
  it("begins with the lowest bones, and does not use one bone twice", () => {
    expect(firstChoice(BANK, 0)).toEqual([1, 6, 24, 4]);
    expect(leftFor(BANK, 0, [1, 6, 24, 4], 2, 6)).toBe(0);
    expect(leftFor(BANK, 0, [1, 6, 24, 4], 1, 24)).toBe(1);
  });

  it("tells what is missing, and what comes out", () => {
    const dragon = firstChoice(BANK, 1);
    expect(complete(dragon)).toBe(false);
    expect(resultText(dragon)).toBe("Some bones are missing.");
    expect(resultText([20, 20, 20, 20])).toContain("Level 60, 18,630 health");
  });

  it("forgets a bone that is gone", () => {
    expect(keepChoice({ ram: { 1: 1 } }, 0, [1, 6, 24, 4])).toEqual([1, null, null, null]);
  });

  it("knows the level of every creature that leaves bones", () => {
    for (const kind of BONE_KINDS) expect(fromText(kind)).not.toContain("undefined");
  });
});
