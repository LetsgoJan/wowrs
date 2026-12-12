import { describe, it, expect } from "vitest";
import { JOBS, JOB_LEAVE_RANGE, JOB_START_RANGE, xpForLevel, type JobView } from "@wowrs/shared";
import { testPlayer } from "./testBalls";
import { Jobs, distanceToSpot, type JobGame, type JobOutcome, type WorkSpot } from "./jobs";
import type { Ball } from "./ball";

const SPOT: WorkSpot = { job: "fishing", x: 0, y: 0, radius: 20 };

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
  p.elementXp.water = xpForLevel(level);
  p.coins = 0;
  return p;
}

function setup(outcome: JobOutcome = "success") {
  const games: FakeGame[] = [];
  const jobs = new Jobs(() => [SPOT], {
    fishing: () => {
      const g = new FakeGame(outcome);
      games.push(g);
      return g;
    },
  });
  return { jobs, games };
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

  it("a success gives the job's XP to its element and twice as many coins, and tells the player", () => {
    const { jobs } = setup("success");
    const p = fisher();
    const before = p.elementXp.water;
    jobs.key(p, true);
    jobs.key(p, true);
    expect(p.elementXp.water).toBe(before + JOBS.fishing.xp);
    expect(p.coins).toBe(JOBS.fishing.coins);
    expect(jobs.takeEvents("a")).toEqual([{ type: "reward", job: "fishing", xp: 112, coins: 224 }]);
    expect(jobs.takeEvents("a")).toEqual([]);
  });

  it("a fail gives nothing", () => {
    const { jobs } = setup("fail");
    const p = fisher();
    const before = p.elementXp.water;
    jobs.key(p, true);
    jobs.key(p, true);
    expect(jobs.isWorking("a")).toBe(false);
    expect([p.elementXp.water, p.coins]).toEqual([before, 0]);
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
    expect(other.jobs.takeEvents("a")).toEqual([{ type: "notice", text: "Switch to Water to fish." }]);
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
