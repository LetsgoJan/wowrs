import { describe, it, expect } from "vitest";
import { WOODCUTTING, tileCenter, woodRingRadius, xpForLevel } from "@prymoris/shared";
import { mapFromRows, testPlayer } from "./testBalls";
import { ChoppingGame, isGoodChop } from "./woodcutting";
import { JobSystems } from "./jobGames";

const TRUNK = 14;
/** This long after it started to shrink, the ring is exactly at the trunk's edge. */
const AT_TRUNK = WOODCUTTING.cycleMs * (1 - TRUNK / WOODCUTTING.ringStart);

describe("the shrinking ring", () => {
  it("shrinks from 50 to 0 in 0.9 s; it is not there before and after that", () => {
    expect([0, 450, 900].map(woodRingRadius)).toEqual([50, 25, 0]);
    expect([-1, 901].map(woodRingRadius)).toEqual([null, null]);
  });

  it("a good chop is within 6 units of the trunk's edge (or was, up to 200 ms ago)", () => {
    expect(isGoodChop(AT_TRUNK, TRUNK)).toBe(true);
    expect(isGoodChop(-1, TRUNK)).toBe(false);
    // Ring at 14 + 10 = 24: too early.
    expect(isGoodChop(WOODCUTTING.cycleMs * (1 - 24 / 50), TRUNK)).toBe(false);
    // Ring at 14 - 10 = 4, but it was in the window less than 200 ms ago.
    expect(isGoodChop(WOODCUTTING.cycleMs * (1 - 4 / 50), TRUNK)).toBe(true);
    // It left the window at 756 ms: 200 ms later is just in time, more is too long ago.
    expect(isGoodChop(950, TRUNK)).toBe(true);
    expect(isGoodChop(965, TRUNK)).toBe(false);
  });
});

describe("chopping a tree", () => {
  /** A game whose rings wait these parts (0 to 1) of the longest wait, in turn; the last one again and again. */
  function chopping(...waits: number[]) {
    let i = 0;
    return new ChoppingGame({ job: "woodcutting", x: 0, y: 0, radius: TRUNK }, () => waits[Math.min(i++, waits.length - 1)], () => {});
  }

  it("3 good chops in a row fell it; every E brings a new ring", () => {
    const g = chopping(0);
    g.tick(AT_TRUNK);
    expect(g.key(true)).toBeNull();
    expect(g.view()).toMatchObject({ chops: 1, ring: 1 });
    g.tick(AT_TRUNK);
    expect(g.key(true)).toBeNull();
    g.tick(AT_TRUNK);
    expect(g.key(true)).toBe("success");
  });

  it("a miss loses the good chops", () => {
    const g = chopping(0);
    for (let i = 0; i < 2; i++) {
      g.tick(AT_TRUNK);
      g.key(true);
    }
    expect(g.view()).toMatchObject({ chops: 2, ring: 2 });
    g.tick(100);
    expect(g.key(true)).toBeNull(); // ring at 44
    expect(g.view()).toMatchObject({ chops: 0, ring: 3 });
  });

  it("every ring waits for a random time first, that the client is told; E during it is a miss", () => {
    const g = chopping(0.5, 1, 0);
    expect(g.view()).toMatchObject({ ring: 0, waitMs: 600 });
    g.tick(600 + AT_TRUNK);
    g.key(true);
    expect(g.view()).toMatchObject({ chops: 1, ring: 1, waitMs: 1200 });
    g.tick(AT_TRUNK); // the ring is not there yet
    g.key(true);
    expect(g.view()).toMatchObject({ chops: 0, ring: 2, waitMs: 0 });
  });

  it("without E a new ring comes, and the good chops stay; E just after the old one is still in time", () => {
    const g = chopping(0, 0, 0.5);
    g.tick(AT_TRUNK);
    g.key(true);
    g.tick(WOODCUTTING.cycleMs + 40);
    expect(g.view()).toMatchObject({ chops: 1, ring: 2, waitMs: 600 });
    g.key(true); // 940 ms after the ring started: it was at the trunk less than 200 ms ago
    expect(g.view()).toMatchObject({ chops: 2, ring: 3 });
  });

  it("pressing E fast all the time never fells it", () => {
    const g = chopping(0);
    for (let i = 0; i < 100; i++) {
      expect(g.key(true)).toBeNull();
      g.key(false);
      g.tick(50);
    }
    expect(g.view().chops).toBe(0);
  });

  it("E at a fixed interval (an autoclicker) mostly misses, whatever the interval", () => {
    // A simple random generator with a fixed seed, so the test always does the same.
    let seed = 1;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let interval = 100; interval <= 4000; interval += 50) {
      const presses = 1500;
      let good = 0;
      let g = new ChoppingGame({ job: "woodcutting", x: 0, y: 0, radius: TRUNK }, random, () => {});
      for (let i = 0; i < presses; i++) {
        for (let t = 0; t < interval; t += 50) g.tick(50);
        const felled = g.key(true) === "success";
        if (felled || g.view().chops > 0) good++;
        if (felled) g = new ChoppingGame({ job: "woodcutting", x: 0, y: 0, radius: TRUNK }, random, () => {});
      }
      expect(good / presses, `every ${interval} ms`).toBeLessThan(0.45);
    }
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
