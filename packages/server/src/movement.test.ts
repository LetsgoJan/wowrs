import { describe, it, expect } from "vitest";
import { BALL_RADIUS, MOVE_SPEED, WORLD_SIZE } from "@wowrs/shared";
import { distanceUntilContact, move } from "./movement";
import { testGoblin, testPlayer, withInput } from "./testBalls";

const TOUCH = 2 * BALL_RADIUS;

describe("distanceUntilContact", () => {
  it("is the gap when moving straight at the other ball", () => {
    // Other ball 50 to the right, moving right: offset is (-50, 0).
    expect(distanceUntilContact(-50, 0, 1, 0)).toBeCloseTo(50 - TOUCH);
  });

  it("is Infinity when moving away or passing by", () => {
    expect(distanceUntilContact(-50, 0, -1, 0)).toBe(Infinity);
    expect(distanceUntilContact(-50, 0, 0, 1)).toBe(Infinity);
    expect(distanceUntilContact(-50, -TOUCH - 1, 1, 0)).toBe(Infinity);
  });

  it("is 0 when already touching and moving towards the other", () => {
    expect(distanceUntilContact(-TOUCH, 0, 1, 0)).toBe(0);
    expect(distanceUntilContact(-TOUCH, 0, Math.SQRT1_2, Math.SQRT1_2)).toBe(0);
  });
});

describe("move", () => {
  it("moves at MOVE_SPEED in the input direction", () => {
    const p = withInput(testPlayer("a", 500, 500), { right: true });
    move(p, 1000, []);
    expect(p).toMatchObject({ x: 500 + MOVE_SPEED, y: 500 });
  });

  it("does nothing without input", () => {
    const p = testPlayer("a", 500, 500);
    move(p, 1000, []);
    expect(p).toMatchObject({ x: 500, y: 500 });
  });

  it("stays inside the world", () => {
    const p = withInput(testPlayer("a", 15, 15), { up: true, left: true });
    move(p, 1000, []);
    expect(p).toMatchObject({ x: BALL_RADIUS, y: BALL_RADIUS });
    withInput(p, { down: true, right: true });
    move(p, 100_000, []);
    expect(p).toMatchObject({ x: WORLD_SIZE - BALL_RADIUS, y: WORLD_SIZE - BALL_RADIUS });
  });

  it("stops against an obstacle without moving it", () => {
    const p = withInput(testPlayer("a", 500, 500), { right: true });
    const npc = testGoblin("n", 550, 500);
    move(p, 1000, [npc]);
    expect(p.x).toBeCloseTo(550 - TOUCH);
    expect(npc).toMatchObject({ x: 550, y: 500 });
  });
});
