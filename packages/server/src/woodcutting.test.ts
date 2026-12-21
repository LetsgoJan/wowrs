import { describe, it, expect } from "vitest";
import { JOBS, WOODCUTTING, tileCenter, woodRingRadius, xpForLevel } from "@wowrs/shared";
import { mapFromRows, testPlayer } from "./testBalls";
import { ChoppingGame, isGoodChop } from "./woodcutting";
import { JobSystems } from "./jobGames";

const TRUNK = 14;
/** The moment (ms) in the first cycle the ring is exactly at the trunk's edge. */
const AT_TRUNK = WOODCUTTING.cycleMs * (1 - TRUNK / WOODCUTTING.ringStart);

describe("the shrinking ring", () => {
  it("shrinks from 50 to 0 in 1.2 s, again and again", () => {
    expect(woodRingRadius(0)).toBe(50);
    expect(woodRingRadius(600)).toBe(25);
    expect(woodRingRadius(1200)).toBe(50);
    expect(woodRingRadius(1800)).toBe(25);
  });

  it("a good chop is within 6 units of the trunk's edge (or was, up to 200 ms ago)", () => {
    expect(isGoodChop(AT_TRUNK, TRUNK)).toBe(true);
    expect(isGoodChop(AT_TRUNK + WOODCUTTING.cycleMs, TRUNK)).toBe(true);
    // Ring at 14 + 10 = 24: too early.
    expect(isGoodChop(WOODCUTTING.cycleMs * (1 - 24 / 50), TRUNK)).toBe(false);
    // Ring at 14 - 10 = 4, but it was in the window less than 200 ms ago.
    expect(isGoodChop(WOODCUTTING.cycleMs * (1 - 4 / 50), TRUNK)).toBe(true);
    // Ring at 1: too long ago.
    expect(isGoodChop(WOODCUTTING.cycleMs * (1 - 1 / 50) + 100, TRUNK)).toBe(false);
  });
});

describe("chopping a tree", () => {
  it("3 good chops fell it; every E starts the ring again, also at another moment", () => {
    const g = new ChoppingGame({ job: "woodcutting", x: 0, y: 0, radius: TRUNK }, () => {});
    g.tick(100);
    expect(g.key(true)).toBeNull(); // ring at 46: nothing
    expect(g.view()).toMatchObject({ chops: 0, swings: 1 });
    g.tick(AT_TRUNK - 100);
    expect(g.view().chops).toBe(0);
    g.tick(100);
    expect(g.key(true)).toBeNull();
    expect(g.view()).toMatchObject({ chops: 1, swings: 2 });
    g.tick(AT_TRUNK);
    expect(g.key(true)).toBeNull();
    g.tick(AT_TRUNK);
    expect(g.key(true)).toBe("success");
  });

  it("pressing E fast while the ring is at the trunk is one chop, and pressing fast all the time is none", () => {
    const g = new ChoppingGame({ job: "woodcutting", x: 0, y: 0, radius: TRUNK }, () => {});
    g.tick(AT_TRUNK);
    for (let i = 0; i < 100; i++) {
      expect(g.key(true)).toBeNull();
      g.key(false);
      g.tick(50);
    }
    expect(g.view()).toMatchObject({ chops: 1, swings: 100 });
  });
});

describe("woodcutting as a job", () => {
  // A choppable tree ("%") next to the spawn.
  const MAP = mapFromRows(["ggggg", "gPg%g", "ggggg"]);
  const tree = { x: tileCenter(3), y: tileCenter(1) };

  function chopper(id: string) {
    const p = testPlayer(id, tree.x - 14 - 10 - 5, tree.y, "nature");
    p.styleXp!.melee.nature = xpForLevel(5);
    p.coins = 0;
    return p;
  }

  function fell(systems: JobSystems, p: ReturnType<typeof chopper>) {
    const players = new Map([[p.id, p]]);
    systems.jobs.key(p, true);
    systems.tick(players, AT_TRUNK);
    for (let i = 0; i < 3; i++) {
      systems.jobs.key(p, true);
      systems.tick(players, AT_TRUNK);
    }
  }

  it("fells the tree: XP, the item, and it is a stump for 30 s", () => {
    const systems = new JobSystems(MAP, () => 0);
    const p = chopper("a");
    fell(systems, p);
    expect(p.inventory).toContain("log");
    expect(p.coins).toBe(0); // coins come when it is handed in
    expect(systems.state().stumps).toEqual([tree]);
    // A stump cannot be chopped.
    systems.jobs.key(p, true);
    expect(systems.jobs.isWorking("a")).toBe(false);
    systems.tick(new Map(), WOODCUTTING.stumpMs);
    expect(systems.state().stumps).toEqual([]);
    systems.jobs.key(p, true);
    expect(systems.jobs.isWorking("a")).toBe(true);
  });

  it("one chopper per tree", () => {
    const systems = new JobSystems(MAP, () => 0);
    systems.jobs.key(chopper("a"), true);
    const b = chopper("b");
    systems.jobs.key(b, true);
    expect(systems.jobs.isWorking("b")).toBe(false);
  });
});
