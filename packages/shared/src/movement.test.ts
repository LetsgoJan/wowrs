import { describe, it, expect } from "vitest";
import { ALTAR_RADIUS, BALL_RADIUS, MOVE_SPEED, NO_INPUT, TILE_SIZE, mapAltars, parseMap, tileCenter, type GameMap, type MoveInput } from "./index";
import { moveBy, movePlayer, type Mover } from "./movement";

/** Map from rows of legend codes (see MAP_LEGEND), e.g. "g" = ground, "r" = rock, "P" = player spawn. */
function mapFromRows(rows: string[]): GameMap {
  return parseMap(rows[0].length, rows.length, rows.join(""));
}

/** Open ground of size x size tiles, with the player spawn on the middle tile. */
function openMap(size: number): GameMap {
  const middle = Math.floor(size / 2);
  return mapFromRows(
    Array.from({ length: size }, (_, y) => (y === middle ? "g".repeat(middle) + "P" + "g".repeat(size - middle - 1) : "g".repeat(size))),
  );
}

function testPlayer(_id: string, x: number, y: number): Mover {
  return { x, y, radius: BALL_RADIUS, input: { ...NO_INPUT } };
}

/** An obstacle the size of a player (as the server tests used for Goblins). */
const testGoblin = testPlayer;

function withInput(ball: Mover, keys: Partial<MoveInput>): Mover {
  ball.input = { ...NO_INPUT, ...keys };
  return ball;
}

const TOUCH = 2 * BALL_RADIUS;
const MAP = openMap(200); // 2000 x 2000 units of open ground
const WORLD_SIZE = 2000;

describe("movePlayer", () => {
  it("moves at MOVE_SPEED in the input direction", () => {
    const p = withInput(testPlayer("a", 500, 500), { right: true });
    movePlayer(p, 1000, [], MAP);
    expect(p).toMatchObject({ x: 500 + MOVE_SPEED, y: 500 });
  });

  it("moves slower with a speed factor", () => {
    const p = withInput(testPlayer("a", 500, 500), { right: true });
    movePlayer(p, 1000, [], MAP, 0.75);
    expect(p.x).toBeCloseTo(500 + MOVE_SPEED * 0.75);
  });

  it("does nothing without input", () => {
    const p = testPlayer("a", 500, 500);
    movePlayer(p, 1000, [], MAP);
    expect(p).toMatchObject({ x: 500, y: 500 });
  });

  it("stays inside the world", () => {
    const p = withInput(testPlayer("a", 15, 15), { up: true, left: true });
    movePlayer(p, 1000, [], MAP);
    expect(p).toMatchObject({ x: BALL_RADIUS, y: BALL_RADIUS });
    withInput(p, { down: true, right: true });
    movePlayer(p, 100_000, [], MAP);
    expect(p).toMatchObject({ x: WORLD_SIZE - BALL_RADIUS, y: WORLD_SIZE - BALL_RADIUS });
  });

  it("stops against an obstacle without moving it", () => {
    const p = withInput(testPlayer("a", 500, 500), { right: true });
    const npc = testGoblin("n", 550, 500);
    movePlayer(p, 1000, [npc], MAP);
    expect(p.x).toBeCloseTo(550 - TOUCH);
    expect(npc).toMatchObject({ x: 550, y: 500 });
  });

  it("slides around an off-center obstacle", () => {
    const p = withInput(testPlayer("a", 500, 500), { right: true });
    const npc = testGoblin("n", 540, 505);
    movePlayer(p, 500, [npc], MAP); // 100 units: enough to get past
    expect(p.x).toBeGreaterThan(560); // past the obstacle
    expect(p.y).toBeLessThan(500); // pushed up around it
    expect(Math.hypot(p.x - npc.x, p.y - npc.y)).toBeGreaterThanOrEqual(TOUCH - 1e-9);
  });

  it("slides along a touching obstacle when moving diagonally into it", () => {
    const p = withInput(testPlayer("a", 500, 500), { right: true, down: true });
    const npc = testGoblin("n", 500 + TOUCH, 500);
    movePlayer(p, 100, [npc], MAP);
    expect(p.y).toBeGreaterThan(505);
    expect(Math.hypot(p.x - npc.x, p.y - npc.y)).toBeGreaterThanOrEqual(TOUCH - 1e-9);
  });

  it("never overlaps an obstacle", () => {
    const npc = testGoblin("n", 500, 500);
    for (const keys of [{ right: true }, { right: true, down: true }, { down: true }]) {
      const p = withInput(testPlayer("a", 460, 470), keys);
      for (let i = 0; i < 20; i++) {
        movePlayer(p, 50, [npc], MAP);
        expect(Math.hypot(p.x - npc.x, p.y - npc.y)).toBeGreaterThanOrEqual(TOUCH - 1e-9);
      }
    }
  });
});

describe("movePlayer: terrain", () => {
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
    movePlayer(p, 1000, [], map);
    expect(p).toMatchObject({ x: wall - BALL_RADIUS, y: 200 });
  });

  it("stops against water and forest too, but walks over other terrain", () => {
    const water = mapFromRows(["ggggwg", "ggggwP", "ggggwg"]);
    const p = withInput(testPlayer("a", 15, 15), { right: true });
    movePlayer(p, 1000, [], water);
    expect(p.x).toBeCloseTo(4 * TILE_SIZE - BALL_RADIUS);

    const forest = withInput(testPlayer("b", 200, 50), { down: true });
    movePlayer(forest, 1000, [], map);
    expect(forest.y).toBeCloseTo(wall - BALL_RADIUS);

    const row = "gsdla" + "g".repeat(200);
    const open = mapFromRows([row, row.slice(0, -1) + "P", row]);
    const q = withInput(testPlayer("c", 15, 15), { right: true });
    movePlayer(q, 500, [], open);
    expect(q.x).toBeCloseTo(15 + MOVE_SPEED / 2);
  });

  it("slides along a wall when moving diagonally into it", () => {
    const p = withInput(testPlayer("a", wall - BALL_RADIUS, 200), { right: true, down: true });
    movePlayer(p, 100, [], map);
    expect(p.x).toBe(wall - BALL_RADIUS);
    expect(p.y).toBeCloseTo(200 + MOVE_SPEED * 0.1 * Math.SQRT1_2);
  });

  it("moves along both axes until one of them hits the wall", () => {
    const p = withInput(testPlayer("a", wall - BALL_RADIUS - 5, 200), { right: true, down: true });
    movePlayer(p, 100, [], map);
    expect(p.x).toBeCloseTo(wall - BALL_RADIUS);
    expect(p.y).toBeCloseTo(200 + MOVE_SPEED * 0.1 * Math.SQRT1_2);
  });

  it("can always move away from a wall", () => {
    const p = withInput(testPlayer("a", wall - BALL_RADIUS, 200), { left: true });
    movePlayer(p, 100, [], map);
    expect(p.x).toBeCloseTo(wall - BALL_RADIUS - MOVE_SPEED * 0.1);
  });

  it("passes through an opening in a wall", () => {
    const p = withInput(testPlayer("a", 50, 20), { right: true });
    movePlayer(p, 1000, [], map);
    expect(p.x).toBeCloseTo(250);
  });

  it("stops in a corner between a wall and an NPC", () => {
    const npc = testGoblin("n", wall - BALL_RADIUS, 200 + TOUCH);
    const p = withInput(testPlayer("a", wall - BALL_RADIUS, 200), { right: true, down: true });
    movePlayer(p, 100, [npc], map);
    expect(p).toMatchObject({ x: wall - BALL_RADIUS, y: 200 });
  });
});

describe("moveBy", () => {
  it("uses the given tile blocker", () => {
    const p = testPlayer("a", 15, 15);
    // Everything from x = 50 blocks.
    moveBy(p, 100, 0, { map: MAP, obstacles: [], blocksTile: (tx) => tx >= 5 });
    expect(p.x).toBeCloseTo(50 - BALL_RADIUS);
  });

  it("does not pass through a wall of one tile, even with a large step", () => {
    const p = testPlayer("a", 15, 15);
    moveBy(p, 500, 0, { map: MAP, obstacles: [], blocksTile: (tx) => tx === 5 });
    expect(p.x).toBeCloseTo(50 - BALL_RADIUS);
  });

  it("uses the radius of the ball against walls, other balls and the edge of the world", () => {
    const small = { ...testPlayer("a", 15, 15), radius: 4 };
    moveBy(small, 500, 0, { map: MAP, obstacles: [], blocksTile: (tx) => tx === 5 });
    expect(small.x).toBeCloseTo(50 - 4); // also not through the thin wall
    const big = { ...testPlayer("b", 100, 100), radius: 25 };
    moveBy(big, 200, 0, { map: MAP, obstacles: [testGoblin("n", 200, 100)], blocksTile: () => false });
    expect(big.x).toBeCloseTo(200 - 25 - BALL_RADIUS);
    moveBy(big, -500, -500, { map: MAP, obstacles: [], blocksTile: () => false });
    expect(big).toMatchObject({ x: 25, y: 25 });
  });
});

describe("mapAltars", () => {
  it("finds the altars in the centers of their tiles, with their element", () => {
    expect(mapAltars(mapFromRows(["gggg", "gPgg", "gggg"]))).toEqual([]);
    expect(mapAltars(mapFromRows(["gggg", "gPAg", "gggg"]))).toEqual([
      { x: tileCenter(2), y: tileCenter(1), radius: ALTAR_RADIUS, element: "nature" },
    ]);
  });
});
