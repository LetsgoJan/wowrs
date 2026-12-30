import { CREW_JOBS, HAMMER_HIT_MS, TICK_MS, type CrewJobId } from "@prymoris/shared";
import { describe, expect, it } from "vitest";
import { Backburn, backburnPay } from "./backburn";
import type { CrewJob } from "./crewJob";
import { LanternKeepers } from "./lanterns";
import { LongNet, insideShape } from "./longNet";
import { crewField } from "./testCrew";
import { Tusker } from "./tusker";
import { TwoHammers } from "./twoHammers";
import { TwoWaves } from "./twoWaves";
import { Whip } from "./whip";

/** A job with two players, a and b; `run` lets time pass. */
function field<T extends CrewJob>(kind: CrewJobId): { job: T; run: (ms: number, each?: () => void) => void; now: () => number } {
  const { world, job } = crewField(kind, ["a", "b"], 3);
  const run = (ms: number, each?: () => void) => {
    for (let t = 0; t < ms; t += TICK_MS) {
      each?.();
      world.tick(TICK_MS);
    }
  };
  return { job: job as unknown as T, run, now: () => world.time };
}

it.each(CREW_JOBS)("%s: a crew that does nothing gets nothing", (kind) => {
  const { job, run } = field(kind);
  run(60_000);
  expect(job.xp).toBe(0);
});

describe("Two Hammers", () => {
  it("gives the second smith what the first struck, and pays only when both strike right", () => {
    const { job, run, now } = field<TwoHammers>("hammers");
    run(3000, () => {
      for (const n of job.notes.filter((o) => o.smith === 0 && !o.done && o.beat <= now())) job.hit("a", n.lane, n.beat + 40);
    });
    const second = job.notes.filter((n) => n.smith === 1);
    expect(second.length).toBeGreaterThan(0);
    expect(second.every((n) => Math.abs(n.at - n.beat - 40) < 1)).toBe(true);
    expect(job.xp).toBe(0);
    run(3000, () => {
      for (const n of job.notes.filter((o) => o.smith === 1 && !o.done && o.beat <= now())) job.hit("b", n.lane, n.beat);
    });
    expect(job.xp).toBeGreaterThan(0);
  });

  it("never pays a note that was struck in the wrong lane, or that the first smith missed", () => {
    const { job, run, now } = field<TwoHammers>("hammers");
    run(12_000, () => {
      for (const n of job.notes.filter((o) => !o.done && o.beat <= now())) job.hit(n.smith === 0 ? "a" : "b", n.smith === 0 ? (n.lane + 1) % 4 : n.lane, n.beat);
    });
    expect(job.xp).toBe(0);
    expect(job.notes.every((n) => n.smith === 0 || n.spoiled)).toBe(true);
  });

  it("does not take a blow at a time that is long ago", () => {
    const { job, run, now } = field<TwoHammers>("hammers");
    run(2000, () => undefined);
    const note = job.notes.find((n) => n.smith === 0)!;
    while (now() < note.beat + HAMMER_HIT_MS + 600) run(TICK_MS);
    job.hit("a", note.lane, note.beat);
    expect(job.notes.some((n) => n.smith === 1)).toBe(false);
  });
});

it("Lantern Keepers: a gust drives a lantern away from the player, and the player back", () => {
  const { job, run } = field<LanternKeepers>("lanterns");
  run(1000);
  const [me, lantern] = [job.crew[0], job.lanterns[0]];
  Object.assign(lantern, { x: me.x + 20, y: me.y, z: 40 });
  job.key("a", true);
  job.key("a", false);
  expect(lantern.vx).toBeGreaterThan(100);
  expect(lantern.vz).toBeGreaterThan(50);
  expect(me.vx).toBeLessThan(-200);
});

describe("Tusker", () => {
  it("lets nobody shout twice in a row", () => {
    const { job, run } = field<Tusker>("tusker");
    run(100);
    job.key("a", true);
    expect(job.prey).toBe("a");
    run(800);
    job.key("a", false);
    job.key("a", true);
    expect(job.ready).toEqual(["b"]);
    job.key("b", true);
    expect(job.prey).toBe("b");
    expect(job.ready).toEqual(["a"]);
  });

  it("pays in the mud, more when more trees fell, and nothing after a living tree", () => {
    const earned = (trees: number, alive: boolean) => {
      const { job, run } = field<Tusker>("tusker");
      run(100);
      const [a, b] = job.crew;
      Object.assign(b, { x: 100, y: 60 });
      job.key("a", true);
      const row = (x: number) => ({ x, y: 350 });
      Object.assign(job.boar, { x: 200, y: 350, a: 0 });
      Object.assign(a, { x: 900, y: 350 });
      job.trees = Array.from({ length: trees }, (_, i) => ({ ...job.trees[i], ...row(260 + i * 40), alive: false }));
      if (alive) job.trees.push({ ...job.trees[0], ...row(480), alive: true });
      job.mud = [{ x: 600, y: 350, r: 48 }];
      run(3500);
      return job.xp;
    };
    expect(earned(1, false)).toBeGreaterThan(0);
    expect(earned(4, false)).toBeGreaterThan(earned(1, false) * 6);
    expect(earned(4, true)).toBe(0);
  });
});

it("The Backburn: the pay halves every 30 seconds after a minute, and for every hut", () => {
  expect(backburnPay(60, 0)).toBe(1);
  expect(backburnPay(90, 0)).toBe(0.5);
  expect(backburnPay(60, 2)).toBe(0.25);
  expect(backburnPay(5, 0)).toBe(1.5);
  const { job } = field<Backburn>("backburn");
  expect(job.huts.length).toBe(5);
  // Fire crosses no path: no hut stands in the same part as another, and there is grass around all.
  expect(job.field.filter((_, i) => job.isGrass(i)).length).toBeGreaterThan(1500);
});

it("Two Waves: every seam can be split, but not with fuses that are as long as each other", () => {
  const { job, run } = field<TwoWaves>("waves");
  for (let i = 0; i < 4; i++) {
    let best = 0;
    let even = 0;
    for (let a = 0; a < job.holes.length; a++) {
      for (let b = a + 1; b < job.holes.length; b++) {
        for (let d = -1.4; d <= 1.4; d += 0.05) {
          const on = job.ore.filter((at) => {
            const [first, second] = job.arrivals(at, [{ hole: a, seconds: Math.max(0, d) }, { hole: b, seconds: Math.max(0, -d) }]);
            return ((second - first) * 260) / 2 <= job.slack;
          }).length;
          best = Math.max(best, on / job.ore.length);
          if (Math.abs(d) < 0.02) even = Math.max(even, on / job.ore.length);
        }
      }
    }
    expect(best).toBeGreaterThan(0.85);
    expect(even).toBeLessThan(best);
    run(45_000);
  }
});

describe("The Long Net", () => {
  it("knows what is in the net", () => {
    const square = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }];
    expect(insideShape({ x: 5, y: 5 }, square)).toBe(true);
    expect(insideShape({ x: 15, y: 5 }, square)).toBe(false);
  });

  it("does not let the players go further apart than the net reaches", () => {
    const { job, run } = field<LongNet>("net");
    const [a, b] = job.crew;
    Object.assign(a, { x: 100, y: 380 });
    Object.assign(b, { x: 1100, y: 380 });
    run(100);
    expect(Math.hypot(b.x - a.x, b.y - a.y)).toBeLessThanOrEqual(job.netLength(2) + 1);
  });
});

it("The Whip: a skater alone never gets fast enough to cut", () => {
  const { job, run } = field<Whip>("whip");
  let top = 0;
  Object.assign(job.skaters[0], { x: 60, y: 200 });
  Object.assign(job.skaters[1], { x: 60, y: 260 });
  for (const p of job.crew) p.input = { up: false, down: false, left: false, right: true };
  run(5000, () => {
    top = Math.max(top, ...job.skaters.map((s) => Math.hypot(s.vx, s.vy)));
  });
  expect(top).toBeGreaterThan(200);
  expect(top).toBeLessThan(350);
});
