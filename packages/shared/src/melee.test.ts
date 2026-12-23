import { describe, it, expect } from "vitest";
import { MELEE_RANGE, meleeRange, swingFactor, swingTouches } from "./melee";

const swing = { x: 0, y: 0, angle: 0, range: MELEE_RANGE };
/** A circle of radius 5 at this distance, this many degrees from the direction of the swing. */
const at = (distance: number, degrees: number, radius = 5) => ({ x: distance * Math.cos((degrees * Math.PI) / 180), y: distance * Math.sin((degrees * Math.PI) / 180), radius });

describe("swingTouches", () => {
  it("reaches 40 units from the middle of a player, to the edge of the target", () => {
    expect(swingTouches(swing, at(44.9, 0))).toBe(true);
    expect(swingTouches(swing, at(45.1, 0))).toBe(false);
  });

  it("is a fan of 45 degrees: 22.5 to each side, and whose edge is in it", () => {
    for (const side of [1, -1]) {
      expect(swingTouches(swing, at(30, side * 22, 0.1))).toBe(true);
      expect(swingTouches(swing, at(30, side * 23, 0.1))).toBe(false);
      expect(swingTouches(swing, at(30, side * 31))).toBe(true); // 8.5 degrees beside it: 4.4 units
      expect(swingTouches(swing, at(30, side * 33))).toBe(false);
    }
    expect(swingTouches(swing, at(20, 180))).toBe(false);
  });

  it("works in every direction, also where the angle goes around", () => {
    const left = { ...swing, angle: Math.PI };
    expect(swingTouches(left, at(30, -179))).toBe(true);
    expect(swingTouches(left, at(30, 0))).toBe(false);
  });

  it("a round swing hits on every side", () => {
    expect(swingTouches({ ...swing, round: true }, at(30, 180))).toBe(true);
    expect(swingTouches({ ...swing, round: true }, at(46, 180))).toBe(false);
  });

  it("everybody reaches as far beyond its edge as a player", () => {
    expect([meleeRange(10), meleeRange(26), meleeRange(6)]).toEqual([40, 56, 36]);
  });
});

it("a swing does less to each target the more it hits: 100%, 85%, 70%, and 60% from four", () => {
  expect([1, 2, 3, 4, 5, 20].map(swingFactor)).toEqual([1, 0.85, 0.7, 0.6, 0.6, 0.6]);
});
