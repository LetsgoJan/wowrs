import { describe, it, expect } from "vitest";
import { BALL_RADIUS, MOVE_SPEED, TILE_SIZE } from "@wowrs/shared";
import { distanceUntilContact, move } from "./movement";
import { mapFromRows, openMap, testGoblin, testPlayer, withInput } from "./testBalls";

const TOUCH = 2 * BALL_RADIUS;
const MAP = openMap(200); // 2000 x 2000 units of open ground
const WORLD_SIZE = 2000;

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
    move(p, 1000, [], MAP);
    expect(p).toMatchObject({ x: 500 + MOVE_SPEED, y: 500 });
  });

  it("does nothing without input", () => {
    const p = testPlayer("a", 500, 500);
    move(p, 1000, [], MAP);
    expect(p).toMatchObject({ x: 500, y: 500 });
  });

  it("stays inside the world", () => {
    const p = withInput(testPlayer("a", 15, 15), { up: true, left: true });
    move(p, 1000, [], MAP);
    expect(p).toMatchObject({ x: BALL_RADIUS, y: BALL_RADIUS });
    withInput(p, { down: true, right: true });
    move(p, 100_000, [], MAP);
    expect(p).toMatchObject({ x: WORLD_SIZE - BALL_RADIUS, y: WORLD_SIZE - BALL_RADIUS });
  });

  it("stops against an obstacle without moving it", () => {
    const p = withInput(testPlayer("a", 500, 500), { right: true });
    const npc = testGoblin("n", 550, 500);
    move(p, 1000, [npc], MAP);
    expect(p.x).toBeCloseTo(550 - TOUCH);
    expect(npc).toMatchObject({ x: 550, y: 500 });
  });
});

describe("move: terrain", () => {
  // Ground with a rock wall in column 10 (x 100..110) and a forest wall in row 10 (y 100..110),
  // except for an opening at the top of the rock wall.
  const rows = Array.from({ length: 30 }, (_, y) =>
    [...Array(30).keys()]
      .map((x) => (x === 29 && y === 29 ? "P" : x === 10 && y > 3 ? "r" : y === 10 && x > 10 ? "f" : "g"))
      .join(""),
  );
  const map = mapFromRows(rows);
  const wall = 10 * TILE_SIZE;

  it("stops against blocking terrain", () => {
    const p = withInput(testPlayer("a", 50, 200), { right: true });
    move(p, 1000, [], map);
    expect(p).toMatchObject({ x: wall - BALL_RADIUS, y: 200 });
  });

  it("stops against water and forest too, but walks over other terrain", () => {
    const water = mapFromRows(["ggggwg", "ggggwP", "ggggwg"]);
    const p = withInput(testPlayer("a", 15, 15), { right: true });
    move(p, 1000, [], water);
    expect(p.x).toBeCloseTo(4 * TILE_SIZE - BALL_RADIUS);

    const forest = withInput(testPlayer("b", 200, 50), { down: true });
    move(forest, 1000, [], map);
    expect(forest.y).toBeCloseTo(wall - BALL_RADIUS);

    const row = "gsdla" + "g".repeat(200);
    const open = mapFromRows([row, row.slice(0, -1) + "P", row]);
    const q = withInput(testPlayer("c", 15, 15), { right: true });
    move(q, 500, [], open);
    expect(q.x).toBeCloseTo(15 + MOVE_SPEED / 2);
  });

  it("slides along a wall when moving diagonally into it", () => {
    const p = withInput(testPlayer("a", wall - BALL_RADIUS, 200), { right: true, down: true });
    move(p, 100, [], map);
    expect(p.x).toBe(wall - BALL_RADIUS);
    expect(p.y).toBeCloseTo(200 + MOVE_SPEED * 0.1 * Math.SQRT1_2);
  });

  it("moves along both axes until one of them hits the wall", () => {
    const p = withInput(testPlayer("a", wall - BALL_RADIUS - 5, 200), { right: true, down: true });
    move(p, 100, [], map);
    expect(p.x).toBeCloseTo(wall - BALL_RADIUS);
    expect(p.y).toBeCloseTo(200 + MOVE_SPEED * 0.1 * Math.SQRT1_2);
  });

  it("can always move away from a wall", () => {
    const p = withInput(testPlayer("a", wall - BALL_RADIUS, 200), { left: true });
    move(p, 100, [], map);
    expect(p.x).toBeCloseTo(wall - BALL_RADIUS - MOVE_SPEED * 0.1);
  });

  it("passes through an opening in a wall", () => {
    const p = withInput(testPlayer("a", 50, 20), { right: true });
    move(p, 1000, [], map);
    expect(p.x).toBeCloseTo(250);
  });

  it("still does not slide around an NPC next to a wall", () => {
    const npc = testGoblin("n", wall - BALL_RADIUS, 200 + TOUCH);
    const p = withInput(testPlayer("a", wall - BALL_RADIUS, 200), { right: true, down: true });
    move(p, 100, [npc], map);
    expect(p).toMatchObject({ x: wall - BALL_RADIUS, y: 200 });
  });
});
