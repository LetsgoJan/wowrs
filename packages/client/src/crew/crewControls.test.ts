import { CREW_JOBS, NO_INPUT, type HammersScene } from "@prymoris/shared";
import { describe, expect, it } from "vitest";
import { LaneKeys, laneAt } from "./crewControls";
import { CrewSounds } from "./crewSounds";
import { crewView, hourly } from "./crewView";

describe("Two Hammers", () => {
  it("strikes once for every key that goes down", () => {
    const keys = new LaneKeys();
    expect(keys.press({ ...NO_INPUT, left: true }, 10)).toEqual([{ type: "crewHit", lane: 0, at: 10 }]);
    expect(keys.press({ ...NO_INPUT, left: true, right: true }, 20)).toEqual([{ type: "crewHit", lane: 3, at: 20 }]);
    expect(keys.press({ ...NO_INPUT, right: true }, 30)).toEqual([]);
    expect(keys.press({ ...NO_INPUT, left: true, down: true, up: true }, 40).map((m) => m.type === "crewHit" && m.lane)).toEqual([0, 1, 2]);
  });

  it("has four lanes on a touch screen", () => {
    expect([0, 199, 201, 799, 900].map((x) => laneAt(x, 800))).toEqual([0, 0, 1, 3, 3]);
  });

  it("is heard for every own blow that hits", () => {
    const scene = (done?: "hit"): HammersScene => ({ job: "hammers", crew: ["a", "b"], tempo: 3, xp: 0, startsAt: 0, news: null, bars: [], row: 0, best: 0, blade: 0, notes: [{ id: 1, smith: 0, lane: 2, at: 0, beat: 0, ...(done ? { done } : {}) }] });
    const sounds = new CrewSounds();
    expect(sounds.update(scene(), "a")).toEqual([]);
    expect(sounds.update(scene("hit"), "a")).toEqual([{ sound: "clink" }]);
    expect(sounds.update(scene("hit"), "a")).toEqual([]);
  });
});

it("shows the whole field of every job, on every screen", () => {
  for (const job of CREW_JOBS) for (const screen of [{ width: 1600, height: 900 }, { width: 740, height: 360 }]) expect(crewView(job, screen).zoom).toBeGreaterThan(0.2);
});

it("tells the XP in an hour when it knows enough", () => {
  expect(hourly(500, 10_000)).toBeNull();
  expect(hourly(1000, 60_000)).toBe(60_000);
});
