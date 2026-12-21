import { describe, it, expect } from "vitest";
import { BALL_RADIUS, BREWING, JOBS, TOWN_MAP, brewingValves, mapWorkObjects, tileCenter, xpForLevel, emptyInventory } from "@wowrs/shared";
import { mapFromRows, testPlayer } from "./testBalls";
import { BrewingGame } from "./brewing";
import { JobSystems } from "./jobGames";

const VALVES = [
  { x: 0, y: -18 },
  { x: 16, y: 9 },
  { x: -16, y: 9 },
];

describe("brewing", () => {
  const at = (v: { x: number; y: number }) => testPlayer("a", v.x, v.y + 5, "steam");

  it("E while touching the whistling valve releases it; the next valve whistles and the gauge starts again", () => {
    const g = new BrewingGame({ x: 0, y: 0 }, VALVES, () => 0);
    expect(g.view().whistling).toBe(0);
    g.tick(2000);
    expect(g.view().pressure).toBeCloseTo(0.8);
    expect(g.key(true, at(VALVES[1]))).toBeNull(); // not the whistling one: nothing
    expect(g.view().releases).toBe(0);
    expect(g.key(true, at(VALVES[0]))).toBeNull();
    expect(g.view()).toMatchObject({ releases: 1, whistling: 1, pressure: 0 });
  });

  it("5 releases fill a barrel", () => {
    const g = new BrewingGame({ x: 0, y: 0 }, VALVES, () => 0);
    let outcome = null;
    for (let i = 0; i < BREWING.releases; i++) outcome = g.key(true, at(VALVES[g.view().whistling]));
    expect(outcome).toBe("success");
  });

  it("a full gauge bursts the barrel", () => {
    const g = new BrewingGame({ x: 0, y: 0 }, VALVES, () => 0);
    expect(g.tick(BREWING.fillMs + BREWING.graceMs)).toBeNull();
    expect(g.tick(10)).toBe("fail");
  });
});

describe("the valves", () => {
  it("sit on the rim, as far apart as possible, on sides a ball can reach", () => {
    // A kettle ("$") against a wall ("#") on its left.
    const rows = Array.from({ length: 11 }, (_, y) => "###" + (y === 5 ? "gg$ggggP" : "gggggggg"));
    const map = mapFromRows(rows);
    const kettle = { x: tileCenter(5), y: tileCenter(5), radius: 14 };
    const valves = brewingValves(map, kettle);
    expect(valves).toHaveLength(3);
    for (const v of valves) {
      expect(Math.hypot(v.x - kettle.x, v.y - kettle.y)).toBeCloseTo(18);
      // None on the side of the wall (west).
      const fromWest = Math.abs(Math.atan2(v.y - kettle.y, v.x - kettle.x));
      expect(fromWest).toBeLessThan((3 * Math.PI) / 4);
    }
  });

  it("in the town: the brewery kettle has 3 valves that are all reachable", () => {
    const kettle = mapWorkObjects(TOWN_MAP).find((o) => o.type === "brewingKettle")!;
    const valves = brewingValves(TOWN_MAP, kettle);
    const angles = valves.map((v) => Math.atan2(v.y - kettle.y, v.x - kettle.x));
    expect(new Set(angles).size).toBe(3);
  });
});

describe("brewing as a job", () => {
  it("at the kettle with steam active and level 10", () => {
    const map = mapFromRows(["ggggggg", "gggggPg", "ggg$ggg", "ggggggg", "ggggggg"]);
    const systems = new JobSystems(map, () => 0);
    const p = testPlayer("a", tileCenter(3), tileCenter(2) - 14 - BALL_RADIUS, "steam");
    p.styleXp!.melee.steam = xpForLevel(10);
    p.coins = 0;
    p.inventory = emptyInventory();
    p.inventory[0] = "malt";
    systems.jobs.key(p, true);
    for (let i = 0; i < BREWING.releases; i++) {
      const view = systems.jobs.view("a");
      if (view?.job !== "brewing") throw new Error("not brewing");
      const valve = view.valves[view.whistling];
      p.x = valve.x;
      p.y = valve.y;
      systems.jobs.key(p, true);
    }
    expect(p.inventory!.slice(0, 2)).toEqual(["barrelOfAle", null]); // the raw item became the job's item
    expect(p.coins).toBe(0); // coins come when it is handed in
  });
});
