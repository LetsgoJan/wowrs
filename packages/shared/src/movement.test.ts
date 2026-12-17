import { describe, it, expect } from "vitest";
import { ACCELERATION_MS, ALTAR_RADIUS, BALL_RADIUS, MOVE_SPEED, MOVE_STEP_MS, NO_INPUT, TILE_SIZE, mapAltars, parseMap, tileCenter, type GameMap, type MoveInput } from "./index";
import { moveBy, stepPlayer, type Circle, type Mover } from "./movement";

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
  return { x, y, radius: BALL_RADIUS, vx: 0, vy: 0 };
}

/** An obstacle the size of a player (as the server tests used for Goblins). */
const testGoblin = testPlayer;

/** Steps per second, and steps for a time in ms. */
const steps = (ms: number) => Math.round(ms / MOVE_STEP_MS);

/** Holds `keys` for `ms` (in whole steps). */
function walk(ball: Mover, keys: Partial<MoveInput>, ms: number, obstacles: Circle[] = [], map: GameMap = MAP, speedFactor = 1): Mover {
  for (let i = 0; i < steps(ms); i++) stepPlayer(ball, { ...NO_INPUT, ...keys }, obstacles, map, speedFactor);
  return ball;
}

const speedOf = (b: Mover) => Math.hypot(b.vx, b.vy);
const TOUCH = 2 * BALL_RADIUS;
const MAP = openMap(200); // 2000 x 2000 units of open ground
const WORLD_SIZE = 2000;

describe("the bounds of a map", () => {
  it("stop a ball like the edge of the map does, and it slides along them", () => {
    const map: GameMap = { ...MAP, bounds: { left: 400, top: 300, right: 700, bottom: 900 } };
    const p = walk(testPlayer("a", 500, 500), { right: true, down: true }, 5000, [], map);
    expect([p.x, p.y]).toEqual([700 - BALL_RADIUS, 900 - BALL_RADIUS]);
    walk(p, { left: true, up: true }, 5000, [], map);
    expect([p.x, p.y]).toEqual([400 + BALL_RADIUS, 300 + BALL_RADIUS]);
  });
});

describe("stepPlayer: velocity", () => {
  it("accelerates from standing still to MOVE_SPEED in ACCELERATION_MS", () => {
    const p = walk(testPlayer("a", 500, 500), { right: true }, ACCELERATION_MS / 2);
    expect(p.vx).toBeCloseTo(MOVE_SPEED / 2);
    walk(p, { right: true }, ACCELERATION_MS / 2);
    expect(p.vx).toBeCloseTo(MOVE_SPEED);
    // On average half the top speed while speeding up.
    expect(p.x - 500).toBeCloseTo((MOVE_SPEED * ACCELERATION_MS) / 1000 / 2, -1);
    walk(p, { right: true }, 1000);
    expect(p.vx).toBeCloseTo(MOVE_SPEED); // never faster
    expect(p.vy).toBe(0);
  });

  it("slows down to standing still in ACCELERATION_MS when the keys are released", () => {
    const p = walk(testPlayer("a", 500, 500), { right: true }, 1000);
    walk(p, {}, ACCELERATION_MS / 2);
    expect(p.vx).toBeCloseTo(MOVE_SPEED / 2);
    walk(p, {}, ACCELERATION_MS / 2);
    expect(speedOf(p)).toBe(0);
    const x = p.x;
    walk(p, {}, 1000);
    expect(p.x).toBe(x);
  });

  it("does nothing without input", () => {
    const p = walk(testPlayer("a", 500, 500), {}, 1000);
    expect(p).toMatchObject({ x: 500, y: 500, vx: 0, vy: 0 });
  });

  it("is as fast diagonally as straight", () => {
    const p = walk(testPlayer("a", 500, 500), { right: true, down: true }, 1000);
    expect(speedOf(p)).toBeCloseTo(MOVE_SPEED);
    expect(p.vx).toBeCloseTo(p.vy);
  });

  it("turns at the same rate: going back first stops, then speeds up the other way", () => {
    const p = walk(testPlayer("a", 500, 500), { right: true }, 1000);
    walk(p, { left: true }, ACCELERATION_MS);
    expect(p.vx).toBeCloseTo(0);
    walk(p, { left: true }, ACCELERATION_MS);
    expect(p.vx).toBeCloseTo(-MOVE_SPEED);
  });

  it("has a lower top speed with a slow, and slows down to it at the same rate", () => {
    const p = walk(testPlayer("a", 500, 500), { right: true }, 1000);
    walk(p, { right: true }, ACCELERATION_MS / 2, [], MAP, 0.5); // from 200 to 100: half of a full stop
    expect(p.vx).toBeCloseTo(MOVE_SPEED / 2);
    walk(p, { right: true }, 1000, [], MAP, 0.5);
    expect(p.vx).toBeCloseTo(MOVE_SPEED / 2);
  });

  it("stops right away when frozen (speed factor 0), and speeds up from 0 after thawing", () => {
    const p = walk(testPlayer("a", 500, 500), { right: true }, 1000);
    const x = p.x;
    walk(p, { right: true }, 100, [], MAP, 0);
    expect(p).toMatchObject({ x, vx: 0, vy: 0 });
    walk(p, { right: true }, ACCELERATION_MS / 2);
    expect(p.vx).toBeCloseTo(MOVE_SPEED / 2);
  });

  it("is the same every time for the same steps (client and server agree)", () => {
    const keys: Partial<MoveInput>[] = [{ right: true }, { right: true, up: true }, {}, { left: true }];
    const run = () => {
      const p = testPlayer("a", 500, 500);
      for (let i = 0; i < 200; i++) stepPlayer(p, { ...NO_INPUT, ...keys[Math.floor(i / 50)] }, [testGoblin("n", 600, 450)], MAP);
      return p;
    };
    expect(run()).toEqual(run());
  });
});

describe("stepPlayer: collisions", () => {
  it("stays inside the world", () => {
    const p = walk(testPlayer("a", 15, 15), { up: true, left: true }, 1000);
    expect(p).toMatchObject({ x: BALL_RADIUS, y: BALL_RADIUS, vx: 0, vy: 0 });
    walk(p, { down: true, right: true }, 20_000);
    expect(p).toMatchObject({ x: WORLD_SIZE - BALL_RADIUS, y: WORLD_SIZE - BALL_RADIUS });
  });

  it("stops against an obstacle without moving it, and loses its velocity into it", () => {
    const npc = testGoblin("n", 550, 500);
    const p = walk(testPlayer("a", 500, 500), { right: true }, 1000, [npc]);
    expect(p.x).toBeCloseTo(550 - TOUCH);
    expect(p.vx).toBeLessThan(MOVE_SPEED * 0.1);
    expect(npc).toMatchObject({ x: 550, y: 500 });
  });

  it("slides around an off-center obstacle", () => {
    const npc = testGoblin("n", 540, 505);
    const p = walk(testPlayer("a", 500, 500), { right: true }, 1000, [npc]);
    expect(p.x).toBeGreaterThan(560); // past the obstacle
    expect(p.y).toBeLessThan(500); // pushed up around it
    expect(Math.hypot(p.x - npc.x, p.y - npc.y)).toBeGreaterThanOrEqual(TOUCH - 1e-9);
  });

  it("slides along a touching obstacle when moving diagonally into it", () => {
    const npc = testGoblin("n", 500 + TOUCH, 500);
    const p = walk(testPlayer("a", 500, 500), { right: true, down: true }, 300, [npc]);
    expect(p.y).toBeGreaterThan(505);
    expect(Math.hypot(p.x - npc.x, p.y - npc.y)).toBeGreaterThanOrEqual(TOUCH - 1e-9);
  });

  it("never overlaps an obstacle", () => {
    const npc = testGoblin("n", 500, 500);
    for (const keys of [{ right: true }, { right: true, down: true }, { down: true }]) {
      const p = testPlayer("a", 460, 470);
      for (let i = 0; i < 120; i++) {
        walk(p, keys, MOVE_STEP_MS, [npc]);
        expect(Math.hypot(p.x - npc.x, p.y - npc.y)).toBeGreaterThanOrEqual(TOUCH - 1e-9);
      }
    }
  });
});

describe("stepPlayer: terrain", () => {
  // Ground with a rock wall in column 10 (x 100..110) and a forest wall in row 10 (y 100..110),
  // except for an opening at the top of the rock wall.
  const rows = Array.from({ length: 30 }, (_, y) =>
    [...Array(30).keys()]
      .map((x) => (x === 29 && y === 29 ? "P" : x === 10 && y > 3 ? "r" : y === 10 && x > 10 ? "f" : "g"))
      .join(""),
  );
  const map = mapFromRows(rows);
  const wall = 10 * TILE_SIZE;

  it("stops against blocking terrain, with no velocity into it", () => {
    const p = walk(testPlayer("a", 50, 200), { right: true }, 1000, [], map);
    expect(p.x).toBeCloseTo(wall - BALL_RADIUS);
    expect(p.y).toBe(200);
    expect(p.vx).toBeLessThan(MOVE_SPEED * 0.1);
  });

  it("stops against water and forest too, but walks over other terrain", () => {
    const water = mapFromRows(["ggggwg", "ggggwP", "ggggwg"]);
    expect(walk(testPlayer("a", 15, 15), { right: true }, 1000, [], water).x).toBeCloseTo(4 * TILE_SIZE - BALL_RADIUS);
    expect(walk(testPlayer("b", 200, 50), { down: true }, 1000, [], map).y).toBeCloseTo(wall - BALL_RADIUS);
    const row = "gsdla" + "g".repeat(200);
    const open = mapFromRows([row, row.slice(0, -1) + "P", row]);
    const q = walk(testPlayer("c", 15, 15), { right: true }, 1000, [], open);
    expect(q.vx).toBeCloseTo(MOVE_SPEED);
  });

  it("slides along a wall when moving diagonally into it, keeping its speed along the wall", () => {
    const p = walk(testPlayer("a", wall - BALL_RADIUS, 150), { right: true, down: true }, 500, [], map);
    expect(p.x).toBeCloseTo(wall - BALL_RADIUS);
    expect(p.y).toBeGreaterThan(180); // not yet at the bottom of the map (y 290)
    expect(p.y).toBeLessThan(290);
    expect(p.vy).toBeGreaterThan(MOVE_SPEED * Math.SQRT1_2 * 0.9);
    expect(p.vy).toBeLessThanOrEqual(MOVE_SPEED * Math.SQRT1_2 + 1e-9);
  });

  it("can always move away from a wall", () => {
    const p = walk(testPlayer("a", wall - BALL_RADIUS, 200), { left: true }, 300, [], map);
    expect(p.x).toBeLessThan(wall - BALL_RADIUS - 5);
  });

  it("passes through an opening in a wall", () => {
    const p = walk(testPlayer("a", 50, 20), { right: true }, 2000, [], map);
    expect(p.x).toBeCloseTo(300 - BALL_RADIUS); // through to the edge of the map
  });

  it("stops in a corner between a wall and an NPC", () => {
    const npc = testGoblin("n", wall - BALL_RADIUS, 200 + TOUCH);
    const p = walk(testPlayer("a", wall - BALL_RADIUS, 200), { right: true, down: true }, 500, [npc], map);
    expect(p.x).toBeCloseTo(wall - BALL_RADIUS);
    expect(p.y).toBeCloseTo(200);
  });
});

describe("stepPlayer: walls in the shape they are drawn", () => {
  /** Ground and rock: rock where `rock(x, y)` for tile (x, y); the player spawn bottom left. */
  function shaped(rock: (x: number, y: number) => boolean, size = 60): GameMap {
    return mapFromRows(
      Array.from({ length: size }, (_, y) => [...Array(size).keys()].map((x) => (x === 0 && y === size - 1 ? "P" : rock(x, y) ? "r" : "g")).join("")),
    );
  }
  // A staircase of rock tiles, drawn as one straight line at 45 degrees: rock where x + y >= 60.
  const slope = shaped((x, y) => x + y >= 60);
  /** How far a point is from that line (positive on the ground side). The line runs through the middles of the tile sides. */
  const fromLine = (b: Circle) => (60 * TILE_SIZE + TILE_SIZE / 2 - b.x - b.y) / Math.SQRT2;

  it("slides along a slanted wall at an even speed, without bumping on the tiles", () => {
    const p = walk(testPlayer("a", 200, 300), { right: true }, 1500, [], slope);
    expect(fromLine(p)).toBeCloseTo(BALL_RADIUS); // it leans against the line
    const speeds: number[] = [];
    let last = { x: p.x, y: p.y };
    for (let i = 0; i < steps(1000); i++) {
      stepPlayer(p, { ...NO_INPUT, right: true }, [], slope);
      speeds.push(Math.hypot(p.x - last.x, p.y - last.y));
      last = { x: p.x, y: p.y };
      expect(fromLine(p)).toBeGreaterThan(BALL_RADIUS - 0.01);
    }
    // Moving right into a wall at 45 degrees: up along it at MOVE_SPEED / sqrt 2.
    const expected = (MOVE_SPEED * Math.SQRT1_2 * MOVE_STEP_MS) / 1000;
    for (const s of speeds) expect(s).toBeCloseTo(expected, 3);
    expect(p.vy).toBeLessThan(0);
  });

  it("does not pass through a slanted wall of one tile", () => {
    // Rock on the diagonal x = y: a band at 45 degrees.
    const band = shaped((x, y) => x === y);
    const p = walk(testPlayer("a", 150, 350), { right: true, up: true }, 2000, [], band);
    expect(p.y).toBeGreaterThan(p.x); // still on its own side
    const back = walk({ ...p }, { left: true, down: true }, 300, [], band);
    expect(back.y - back.x).toBeGreaterThan(p.y - p.x + 50); // and it can move away
  });

  it("is blocked by a cut corner of rock in a ground tile", () => {
    // g r     tiles (30, 30) to (31, 31): the ground tile gets rock in its bottom right corner, so
    // r r     the ball coming from the top left stops against the line x + y = 615, not the corner (310, 310).
    const corner = shaped((x, y) => x >= 30 && x <= 31 && y >= 30 && y <= 31 && !(x === 30 && y === 30));
    const p = walk(testPlayer("a", 260, 260), { right: true, down: true }, 1000, [], corner);
    expect(p.x).toBeCloseTo(p.y);
    expect(p.x + p.y).toBeCloseTo(615 - BALL_RADIUS * Math.SQRT2);
  });
});

describe("moveBy", () => {
  /** Ground with stone from tile x = 5 on, or only in column 5. */
  const STONE_FROM_5 = mapFromRows(Array.from({ length: 30 }, (_, y) => (y === 29 ? "P" : "g").padEnd(5, "g") + "s".repeat(25)));
  const STONE_AT_5 = mapFromRows(Array.from({ length: 30 }, (_, y) => (y === 29 ? "P" : "g").padEnd(5, "g") + "s" + "g".repeat(24)));
  const stone = (t: string) => t === "stone";

  it("uses the given terrain blocker", () => {
    const p = testPlayer("a", 15, 15);
    moveBy(p, 100, 0, { map: STONE_FROM_5, obstacles: [], blocks: stone });
    expect(p.x).toBeCloseTo(50 - BALL_RADIUS);
  });

  it("does not pass through a wall of one tile, even with a large step", () => {
    const p = testPlayer("a", 15, 15);
    moveBy(p, 500, 0, { map: STONE_AT_5, obstacles: [], blocks: stone });
    expect(p.x).toBeCloseTo(50 - BALL_RADIUS);
  });

  it("uses the radius of the ball against walls, other balls and the edge of the world", () => {
    const small = { ...testPlayer("a", 15, 15), radius: 4 };
    moveBy(small, 500, 0, { map: STONE_AT_5, obstacles: [], blocks: stone });
    expect(small.x).toBeCloseTo(50 - 4); // also not through the thin wall
    const big = { ...testPlayer("b", 100, 100), radius: 25 };
    moveBy(big, 200, 0, { map: MAP, obstacles: [testGoblin("n", 200, 100)], blocks: () => false });
    expect(big.x).toBeCloseTo(200 - 25 - BALL_RADIUS);
    moveBy(big, -500, -500, { map: MAP, obstacles: [], blocks: () => false });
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
