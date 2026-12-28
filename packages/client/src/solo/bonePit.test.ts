import type { Bone } from "@prymoris/shared";
import { describe, expect, it } from "vitest";
import { NOTHING_LAID, complete, lay, leftOf, resultText, stillLaid } from "./bonePit";

const BANK = { ram: { 1: 1 }, hooves: { 6: 1, 24: 2 }, club: { 4: 1, 19: 1 } };
const RAM: Bone = { kind: "ram", level: 1 };
const LEGS: Bone = { kind: "hooves", level: 24 };

describe("the window of the Bone Pit", () => {
  it("lays bones in the empty places, and does not use one bone twice", () => {
    const one = lay(BANK, NOTHING_LAID, RAM);
    expect(one).toEqual([RAM, null, null, null]);
    expect(leftOf(BANK, one, RAM)).toBe(0);
    expect(lay(BANK, one, RAM)).toEqual(one);
    expect(lay(BANK, [null, RAM, null, null], LEGS)).toEqual([LEGS, RAM, null, null]);
    const full = [RAM, LEGS, LEGS, { kind: "club", level: 4 }] as const;
    expect(lay(BANK, full, { kind: "club", level: 19 })).toEqual(full);
  });

  it("tells how strong it will be, but not whether the bones fit", () => {
    expect(complete([RAM, null, LEGS, LEGS])).toBe(false);
    expect(resultText([RAM, null, LEGS, LEGS])).toBe("");
    const bone: Bone = { kind: "worm", level: 20 };
    expect(resultText([bone, bone, bone, bone])).toContain("If they fit: level 60, 18,630 health");
  });

  it("takes a bone away that is gone", () => {
    expect(stillLaid({ hooves: { 24: 1 } }, [RAM, LEGS, LEGS, null])).toEqual([null, LEGS, null, null]);
  });
});
