import { describe, it, expect } from "vitest";
import { JOBS, JOB_LEAVE_RANGE, JOB_START_RANGE, emptyInventory, xpForLevel, type JobId, type JobView } from "@wowrs/shared";
import { testPlayer } from "./testBalls";
import { Jobs, distanceToSpot, type JobGame, type JobOutcome, type WorkSpot } from "./jobs";
import type { Ball } from "./ball";

const SPOT: WorkSpot = { job: "fishing", x: 0, y: 0, radius: 20 };
const FURNACE: WorkSpot = { job: "smelting", x: 0, y: 0, radius: 20 };

/** A minigame that ends as soon as E is pressed, with the given outcome. */
class FakeGame implements JobGame {
  ticks = 0;
  constructor(private outcome: JobOutcome) {}
  tick(): JobOutcome {
    this.ticks++;
    return null;
  }
  key(pressed: boolean): JobOutcome {
    return pressed ? this.outcome : null;
  }
  view(): JobView {
    return { job: "fishing", x: 0, y: 0, dipping: false };
  }
}

/** A water player of level 5 just next to the spot. */
function fisher(level = 5, element: Ball["element"] = "water"): Ball {
  const p = testPlayer("a", SPOT.radius + 10 + 15, 0, element);
  p.styleXp!.melee.water = xpForLevel(level);
  p.coins = 0;
  return p;
}

function setup(outcome: JobOutcome = "success", spot: WorkSpot = SPOT) {
  const games: FakeGame[] = [];
  const factory = () => {
    const g = new FakeGame(outcome);
    games.push(g);
    return g;
  };
  const jobs = new Jobs(() => [spot], { [spot.job]: factory } as Partial<Record<JobId, typeof factory>>);
  return { jobs, games };
}

/** A lava player of level 7 next to the furnace, with `ore` iron ore in its inventory. */
function smith(ore: number): Ball {
  const p = testPlayer("a", FURNACE.radius + 10 + 15, 0, "lava");
  p.styleXp!.melee.lava = xpForLevel(7);
  p.coins = 0;
  p.inventory = emptyInventory();
  for (let i = 0; i < ore; i++) p.inventory[i] = "ironOre";
  return p;
}

describe("jobs", () => {
  it("measures the distance from the edge of the ball to the edge of the spot", () => {
    expect(distanceToSpot(testPlayer("a", 100, 0), SPOT)).toBe(100 - 10 - 20);
  });

  it("E near a work spot starts its job; the next E is passed to the minigame", () => {
    const { jobs, games } = setup();
    const p = fisher();
    jobs.key(p, true);
    expect(jobs.isWorking("a")).toBe(true);
    expect(jobs.view("a")).toEqual({ job: "fishing", x: 0, y: 0, dipping: false });
    jobs.key(p, false);
    jobs.key(p, true);
    expect(games).toHaveLength(1);
    expect(jobs.isWorking("a")).toBe(false);
  });

  it("does not start a job farther than the start range from the spot", () => {
    const { jobs } = setup();
    const p = fisher();
    p.x = SPOT.radius + p.radius + JOB_START_RANGE + 1;
    jobs.key(p, true);
    expect(jobs.isWorking("a")).toBe(false);
  });

  it("a success gives the job's XP to its element and its item (no coins yet), and tells the player", () => {
    const { jobs } = setup("success");
    const p = fisher();
    const before = p.elementXp.water;
    jobs.key(p, true);
    jobs.key(p, true);
    expect(p.elementXp.water).toBe(before + JOBS.fishing.xp);
    expect(p.inventory![0]).toBe("fish");
    expect(p.coins).toBe(0);
    expect(jobs.takeEvents("a")).toEqual([{ type: "reward", job: "fishing", xp: 224 }]);
    expect(p.counts).toEqual({ "job:fishing": 1 });
    expect(jobs.takeEvents("a")).toEqual([]);
  });

  it("a success counts for the tutorial task of the job once its NPC was found; a fail does not", () => {
    const { jobs } = setup("success");
    const p = fisher();
    jobs.key(p, true);
    jobs.key(p, true);
    expect(p.tutorial).toEqual({});
    p.tutorial = { fishing: { made: 0, handedIn: 0 } };
    jobs.key(p, true);
    jobs.key(p, true);
    expect(p.tutorial.fishing!.made).toBe(1);

    const failed = setup("fail");
    const q = fisher();
    q.tutorial = { fishing: { made: 0, handedIn: 0 } };
    failed.jobs.key(q, true);
    failed.jobs.key(q, true);
    expect(q.tutorial.fishing!.made).toBe(0);
  });

  it("a gathering job does not start with a full inventory", () => {
    const { jobs } = setup();
    const p = fisher();
    p.inventory = Array.from({ length: 28 }, () => "log" as const);
    jobs.key(p, true);
    expect(jobs.isWorking("a")).toBe(false);
    expect(jobs.takeEvents("a")).toEqual([{ type: "notice", text: "Your inventory is full." }]);
  });

  it("a processing job needs its raw item, and turns it into its item on a success", () => {
    const none = setup("success", FURNACE);
    none.jobs.key(smith(0), true);
    expect(none.jobs.isWorking("a")).toBe(false);
    expect(none.jobs.takeEvents("a")).toEqual([{ type: "notice", text: "You need iron ore. Take some from the crate." }]);

    const { jobs } = setup("success", FURNACE);
    const p = smith(2);
    p.inventory![27] = "fish"; // a full inventory does not matter: the bar takes the ore's slot
    jobs.key(p, true);
    jobs.key(p, true);
    expect(p.inventory!.slice(0, 2)).toEqual(["ironBar", "ironOre"]);
  });

  it("a failed processing job loses its raw item; one that stops keeps it", () => {
    const failed = setup("fail", FURNACE);
    const p = smith(1);
    failed.jobs.key(p, true);
    failed.jobs.key(p, true);
    expect(p.inventory![0]).toBe(null);

    const stopped = setup("success", FURNACE);
    const q = smith(1);
    stopped.jobs.key(q, true);
    q.element = "fire";
    stopped.jobs.tick(new Map([["a", q]]), 50);
    expect(stopped.jobs.isWorking("a")).toBe(false);
    expect(q.inventory![0]).toBe("ironOre");
  });

  it("a fail gives nothing", () => {
    const { jobs } = setup("fail");
    const p = fisher();
    const before = p.elementXp.water;
    jobs.key(p, true);
    jobs.key(p, true);
    expect(jobs.isWorking("a")).toBe(false);
    expect([p.elementXp.water, p.coins]).toEqual([before, 0]);
    expect(p.counts ?? {}).toEqual({});
    expect(jobs.takeEvents("a")).toEqual([]);
  });

  it("needs the required level and the job's element active, and says why not", () => {
    const low = setup();
    low.jobs.key(fisher(4), true);
    expect(low.jobs.isWorking("a")).toBe(false);
    expect(low.jobs.takeEvents("a")).toEqual([{ type: "notice", text: "You need Water level 5 to fish." }]);

    const other = setup();
    other.jobs.key(fisher(5, "fire"), true);
    expect(other.jobs.isWorking("a")).toBe(false);
    expect(other.jobs.takeEvents("a")).toEqual([{ type: "notice", text: "You need Water to fish. Change your element at the Wizard." }]);
  });

  it("stops without reward when the player walks away, switches element or is gone", () => {
    for (const change of [
      (p: Ball) => (p.x = SPOT.radius + p.radius + JOB_LEAVE_RANGE + 1),
      (p: Ball) => (p.element = "fire"),
      null,
    ]) {
      const { jobs, games } = setup();
      const p = fisher();
      jobs.key(p, true);
      jobs.tick(new Map([["a", p]]), 50);
      expect(games[0].ticks).toBe(1);
      if (change) change(p);
      jobs.tick(change ? new Map([["a", p]]) : new Map(), 50);
      expect(jobs.isWorking("a")).toBe(false);
      expect(games[0].ticks).toBe(1);
      expect(p.coins).toBe(0);
    }
  });

  it("a player within the leave range keeps working", () => {
    const { jobs } = setup();
    const p = fisher();
    jobs.key(p, true);
    p.x = SPOT.radius + p.radius + JOB_LEAVE_RANGE - 1;
    jobs.tick(new Map([["a", p]]), 50);
    expect(jobs.isWorking("a")).toBe(true);
  });
});
