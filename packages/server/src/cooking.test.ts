import { describe, it, expect } from "vitest";
import { COOKING, JOBS, itemValue, tileCenter, xpForLevel, emptyInventory } from "@prymoris/shared";
import { mapFromRows, testPlayer } from "./testBalls";
import { CookingGame } from "./cooking";
import { JobSystems } from "./jobGames";

describe("cooking meat", () => {
  const cook = () => new CookingGame({ x: 0, y: 0 }, 4000);

  it("turns from raw to golden brown", () => {
    const g = cook();
    g.tick(2000);
    expect(g.view()).toEqual({ job: "cooking", x: 0, y: 0, stage: "raw", progress: 0.5 });
    g.tick(2000);
    expect(g.view()).toMatchObject({ stage: "golden", progress: 1 });
  });

  it("E while it is golden brown cooks it (also a little after, for the ping)", () => {
    const g = cook();
    g.tick(4100);
    expect(g.key(true)).toBe("success");
    const late = cook();
    late.tick(4000 + COOKING.goldenMs + COOKING.graceMs - 10);
    expect(late.key(true)).toBe("success");
  });

  it("E too early takes it off the fire; no E before it is black burns it", () => {
    const early = cook();
    early.tick(3900);
    expect(early.key(true)).toBe("early");
    const burnt = cook();
    expect(burnt.tick(4000 + COOKING.goldenMs + COOKING.graceMs + 1)).toBe("fail");
    expect(cook().key(false)).toBeNull();
  });
});

describe("cooking as a job", () => {
  it("at the fireplace, with fire active and level 8: E, wait for golden brown, E", () => {
    // A fireplace ("!") next to the spawn.
    const map = mapFromRows(["ggggg", "gPg!g", "ggggg"]);
    const systems = new JobSystems(map, () => 0); // golden after 3.5 s
    const p = testPlayer("a", tileCenter(1), tileCenter(1), "fire");
    p.styleXp!.melee.fire = xpForLevel(8);
    p.coins = 0;
    p.inventory = emptyInventory();
    p.inventory[0] = "rawMeat";
    const players = new Map([["a", p]]);
    systems.jobs.key(p, true);
    expect(systems.jobs.view("a")).toMatchObject({ job: "cooking", stage: "raw" });
    systems.tick(players, COOKING.goldenMinMs + 100);
    systems.jobs.key(p, true);
    expect(p.inventory!.slice(0, 2)).toEqual(["cookedMeat", null]); // the raw item became the job's item
    expect(p.coins).toBe(0); // coins come when it is handed in
    expect(p.styleXp!.melee.fire).toBe(xpForLevel(8) + JOBS.cooking.xp);
  });

  it("too early keeps the raw meat; too late turns it into burnt meat", () => {
    const map = mapFromRows(["ggggg", "gPg!g", "ggggg"]);
    const systems = new JobSystems(map, () => 0); // golden after 3.5 s
    const p = testPlayer("a", tileCenter(1), tileCenter(1), "fire");
    p.styleXp!.melee.fire = xpForLevel(8);
    p.inventory = emptyInventory();
    p.inventory[0] = "rawMeat";
    const players = new Map([["a", p]]);
    systems.jobs.key(p, true);
    systems.tick(players, 1000);
    systems.jobs.key(p, true);
    expect([systems.jobs.isWorking("a"), p.inventory[0], p.styleXp!.melee.fire]).toEqual([false, "rawMeat", xpForLevel(8)]);

    systems.jobs.key(p, true);
    for (let t = 0; t < COOKING.goldenMaxMs + COOKING.goldenMs + COOKING.graceMs + 500; t += 50) systems.tick(players, 50);
    expect([systems.jobs.isWorking("a"), p.inventory[0], p.styleXp!.melee.fire]).toEqual([false, "burntMeat", xpForLevel(8)]);
    expect(itemValue("burntMeat")).toBe(0);
  });
});
