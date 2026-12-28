import type { BossScene, Mark } from "@prymoris/shared";
import { describe, expect, it } from "vitest";
import { SceneBuffer, gliding } from "./sceneBuffer";

const mark = (id: number, at: number): Mark => ({ id, from: at - 600, at, shape: "disc", x: 0, y: 0, r: 40 });
const scene = (marks: Mark[], faces = 0): BossScene => ({ boss: "hermit", bar: { name: "", level: 1, left: 1, parts: [], now: [] }, marks, bolts: [], rings: [], stings: [], faces });

describe("the scenes of a solo boss", () => {
  it("shows the last scene before the time that is on the screen, and how far the next one is", () => {
    const buffer = new SceneBuffer();
    expect(buffer.at(0)).toBeNull();
    buffer.push(1000, scene([], 1));
    buffer.push(2000, scene([], 2));
    // Nothing was sent in between because nothing changed: the way to the next is one tick.
    expect(buffer.at(1500)).toMatchObject({ scene: { faces: 1 }, k: 0 });
    expect(buffer.at(1975)!.k).toBeCloseTo(0.5);
    expect(buffer.at(2000)).toMatchObject({ scene: { faces: 2 }, k: 0 });
  });

  it("knows which attacks landed, and which were called off", () => {
    const buffer = new SceneBuffer();
    buffer.push(0, scene([mark(1, 500), mark(2, 900)]));
    buffer.push(500, scene([]));
    expect(buffer.at(400)!.landed).toEqual([]);
    expect(buffer.at(520)!.landed.map((m) => m.id)).toEqual([1]);
    expect(buffer.at(1000)!.landed).toEqual([]);
  });

  it("lets what moves glide to where it is next", () => {
    expect(gliding([{ id: 1, x: 0, y: 0 }, { id: 2, x: 5, y: 5 }], [{ id: 1, x: 10, y: 20 }], 0.5)).toEqual([{ id: 1, x: 5, y: 10 }, { id: 2, x: 5, y: 5 }]);
  });
});
