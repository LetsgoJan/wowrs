import { describe, it, expect } from "vitest";
import { ICE_SAWING, JOBS, polylineLength, tileCenter, xpForLevel } from "@wowrs/shared";
import { mapFromRows, testPlayer } from "./testBalls";
import { IceSawingGame, lineOnIce, randomSawLine, sawLineOnIce } from "./iceSawing";
import { JobSystems } from "./jobGames";

/** A random that returns the values in turn (then the last one again). */
const sequence = (...values: number[]) => {
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)];
};

describe("the line to saw", () => {
  it("3 straight pieces, 240 units in total, from the start, turning 30 to 90 degrees", () => {
    const line = randomSawLine({ x: 0, y: 0 }, sequence(0, 0, 0.9, 1, 0.2));
    expect(line).toHaveLength(4);
    expect(line[0]).toEqual({ x: 0, y: 0 });
    expect(polylineLength(line)).toBeCloseTo(240);
    expect(line[1].x).toBeCloseTo(80);
    expect(line[1].y).toBeCloseTo(0);
    const turn = (i: number) => {
      const a1 = Math.atan2(line[i].y - line[i - 1].y, line[i].x - line[i - 1].x);
      const a2 = Math.atan2(line[i + 1].y - line[i].y, line[i + 1].x - line[i].x);
      return (Math.abs(a2 - a1) * 180) / Math.PI;
    };
    expect(turn(1)).toBeCloseTo(30);
    expect(turn(2)).toBeCloseTo(90);
  });

  it("is on the ice when it can be", () => {
    // A big lake ("~") with the spawn on its edge.
    const rows = Array.from({ length: 50 }, (_, y) => (y === 0 ? "P" : "g") + "~".repeat(49));
    const map = mapFromRows(rows);
    let n = 0;
    const random = () => (n++ * 0.6180339) % 1;
    const line = sawLineOnIce(map, { x: tileCenter(25), y: tileCenter(25) }, random, 10);
    expect(lineOnIce(map, line, 10)).toBe(true);
  });
});

describe("sawing", () => {
  // Straight to the right: (0, 0) to (240, 0), as 3 pieces.
  const line = () => [
    { x: 0, y: 0 },
    { x: 80, y: 0 },
    { x: 160, y: 0 },
    { x: 240, y: 0 },
  ];
  const ball = (x: number, y: number) => testPlayer("a", x, y, "ice");

  it("following the line saws it; reaching its end is a success", () => {
    const g = new IceSawingGame({ x: 0, y: 0 }, line());
    expect(g.tick(50, ball(20, 5))).toBeNull();
    expect(g.view().sawn).toBe(20);
    for (let x = 40; x < 240; x += 20) expect(g.tick(50, ball(x, -10))).toBeNull();
    expect(g.tick(50, ball(238, 0))).toBe("success");
  });

  it("more than 20 units from the line fails", () => {
    const g = new IceSawingGame({ x: 0, y: 0 }, line());
    expect(g.tick(50, ball(50, 21))).toBe("fail");
  });

  it("no shortcuts: jumping ahead along the line does not saw it", () => {
    const g = new IceSawingGame({ x: 0, y: 0 }, line());
    g.tick(50, ball(200, 0));
    expect(g.view().sawn).toBeLessThan(50);
  });

  it("not at the end within 12 seconds fails", () => {
    const g = new IceSawingGame({ x: 0, y: 0 }, line());
    expect(g.tick(ICE_SAWING.timeMs - 50, ball(10, 0))).toBeNull();
    expect(g.view().msLeft).toBe(50);
    expect(g.tick(50, ball(10, 0))).toBe("fail");
  });
});

describe("ice sawing as a job", () => {
  it("at an ice spot with ice active and level 9", () => {
    const rows = Array.from({ length: 50 }, (_, y) => (y === 0 ? "P" : "g") + (y === 25 ? "~".repeat(24) + "@" + "~".repeat(24) : "~".repeat(49)));
    const map = mapFromRows(rows);
    let n = 0;
    const systems = new JobSystems(map, () => (n++ * 0.6180339) % 1);
    const p = testPlayer("a", tileCenter(26), tileCenter(25), "ice");
    p.styleXp!.melee.ice = xpForLevel(9);
    p.coins = 0;
    const players = new Map([["a", p]]);
    systems.jobs.key(p, true);
    const view = systems.jobs.view("a");
    if (view?.job !== "iceSawing") throw new Error("not sawing");
    // Walk the line.
    const pts = view.points;
    for (let i = 1; i < pts.length; i++) {
      for (let t = 0.1; t <= 1.0001; t += 0.1) {
        p.x = pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t;
        p.y = pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t;
        systems.tick(players, 50);
      }
    }
    expect(p.inventory).toContain("iceBlock");
    expect(p.coins).toBe(0); // coins come when it is handed in
  });
});
