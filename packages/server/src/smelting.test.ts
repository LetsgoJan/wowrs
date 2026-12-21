import { describe, it, expect } from "vitest";
import { JOBS, SMELTING, tileCenter, xpForLevel, emptyInventory } from "@wowrs/shared";
import { mapFromRows, testPlayer } from "./testBalls";
import { SmeltingGame } from "./smelting";
import { JobSystems } from "./jobGames";

describe("smelting", () => {
  it("holding E heats 40 per second; releasing it cools 25 per second", () => {
    const g = new SmeltingGame({ x: 0, y: 0 });
    g.key(true);
    g.tick(1000);
    expect(g.view().temperature).toBe(40);
    g.key(false);
    g.tick(1000);
    expect(g.view().temperature).toBe(15);
    g.tick(2000);
    expect(g.view().temperature).toBe(0);
  });

  it("3 seconds in total in the green zone (60 to 80) smelts a bar", () => {
    const g = new SmeltingGame({ x: 0, y: 0 });
    g.key(true);
    g.tick(1500); // 60
    let outcome = null;
    // Keep it between 60 and 80: heat 0.25 s, cool 0.4 s, in 50 ms ticks.
    for (let i = 0; i < 200 && !outcome; i++) {
      g.key(i % 13 < 5);
      outcome = g.tick(50);
    }
    expect(outcome).toBe("success");
  });

  it("above 95 the ore turns to slag", () => {
    const g = new SmeltingGame({ x: 0, y: 0 });
    g.key(true);
    expect(g.tick(2350)).toBeNull(); // 94
    expect(g.tick(50)).toBe("fail"); // 96
  });
});

describe("smelting as a job", () => {
  it("at the furnace with lava active and level 7", () => {
    const map = mapFromRows(["ggggg", "gPg&g", "ggggg"]);
    const systems = new JobSystems(map, () => 0);
    const p = testPlayer("a", tileCenter(1), tileCenter(1), "lava");
    p.styleXp!.melee.lava = xpForLevel(7);
    p.coins = 0;
    p.inventory = emptyInventory();
    p.inventory[0] = "ironOre";
    const players = new Map([["a", p]]);
    systems.jobs.key(p, true);
    expect(systems.jobs.view("a")).toMatchObject({ job: "smelting", temperature: 0 });
    systems.jobs.key(p, false);
    systems.jobs.key(p, true);
    systems.tick(players, 1750); // 70
    systems.jobs.key(p, false);
    for (let i = 0; i < 100 && systems.jobs.isWorking("a"); i++) {
      systems.jobs.key(p, i % 13 < 5);
      systems.tick(players, 50);
    }
    expect(p.inventory!.slice(0, 2)).toEqual(["ironBar", null]); // the raw item became the job's item
    expect(p.coins).toBe(0); // coins come when it is handed in
  });
});
