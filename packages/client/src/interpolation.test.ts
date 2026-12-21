import { describe, it, expect } from "vitest";
import { DEFAULT_PLAYER_STATS, MOVE_STEP_MS, perElement, type BallState } from "@wowrs/shared";
import { SnapshotBuffer } from "./interpolation";

/** An NPC: it moves by the time of the server. */
function ball(id: string, x: number, y: number, extra: Partial<BallState> = {}): BallState {
  return { ...DEFAULT_PLAYER_STATS, id, name: id, x, y, radius: 10, element: "fire", style: "melee", isNpc: true, health: 100, elementLevels: perElement(1), totalLevel: 7, inCombat: false, frozen: false, friendly: false, availableSpells: [], inputSeq: 0, vx: 0, vy: 0, speedFactor: 1, ...extra };
}

describe("SnapshotBuffer", () => {
  it("returns nothing without snapshots", () => {
    expect(new SnapshotBuffer().sample(0)).toEqual([]);
  });

  it("interpolates the position between two snapshots", () => {
    const buf = new SnapshotBuffer();
    buf.push(0, [ball("a", 0, 100)]);
    buf.push(50, [ball("a", 10, 80)]);
    expect(buf.sample(25)[0]).toMatchObject({ x: 5, y: 90 });
    expect(buf.sample(40)[0]).toMatchObject({ x: 8, y: 84 });
  });

  it("keeps a ball where it was during ticks without a message, and moves it only in the last tick", () => {
    const buf = new SnapshotBuffer();
    buf.push(0, [ball("a", 0, 0)]);
    buf.push(1000, [ball("a", 10, 0)]);
    expect(buf.sample(500)[0].x).toBe(0);
    expect(buf.sample(950)[0].x).toBe(0);
    expect(buf.sample(975)[0].x).toBe(5);
  });

  it("uses the oldest snapshot before the range", () => {
    const buf = new SnapshotBuffer();
    buf.push(100, [ball("a", 0, 0)]);
    buf.push(150, [ball("a", 10, 0)]);
    expect(buf.sample(50)[0].x).toBe(0);
  });

  it("stays at the latest snapshot after the range (no extrapolation)", () => {
    const buf = new SnapshotBuffer();
    buf.push(0, [ball("a", 0, 0)]);
    buf.push(50, [ball("a", 10, 0)]);
    expect(buf.sample(500)[0].x).toBe(10);
  });

  it("advances to the right pair with multiple snapshots", () => {
    const buf = new SnapshotBuffer();
    buf.push(0, [ball("a", 0, 0)]);
    buf.push(50, [ball("a", 10, 0)]);
    buf.push(100, [ball("a", 30, 0)]);
    expect(buf.sample(75)[0].x).toBe(20);
  });

  it("places a new ball directly and drops balls that left", () => {
    const buf = new SnapshotBuffer();
    buf.push(0, [ball("a", 0, 0), ball("gone", 5, 5)]);
    buf.push(50, [ball("a", 10, 0), ball("new", 300, 300)]);
    const result = buf.sample(25);
    expect(result.map((p) => p.id)).toEqual(["a", "new"]);
    expect(result[1]).toMatchObject({ x: 300, y: 300 });
  });

  it("takes element and name from the newest snapshot", () => {
    const buf = new SnapshotBuffer();
    buf.push(0, [ball("a", 0, 0, { element: "fire" })]);
    buf.push(50, [ball("a", 10, 0, { element: "ice" })]);
    expect(buf.sample(25)[0].element).toBe("ice");
  });

  it("interpolates health", () => {
    const buf = new SnapshotBuffer();
    buf.push(0, [ball("a", 0, 0, { health: 50 })]);
    buf.push(50, [ball("a", 0, 0, { health: 60 })]);
    expect(buf.sample(25)[0].health).toBe(55);
  });

  it("is empty after clear", () => {
    const buf = new SnapshotBuffer();
    buf.push(0, [ball("a", 0, 0)]);
    buf.clear();
    expect(buf.sample(0)).toEqual([]);
    expect(buf.timeAt(0)).toBeNull();
  });

  it("shows the server a bit more than a tick in the past", () => {
    const buf = new SnapshotBuffer();
    for (let t = 0; t <= 500; t += 50) buf.push(t, [], t + 9000);
    expect(buf.timeAt(9500)).toBe(425);
  });
});

describe("SnapshotBuffer: players", () => {
  const SPEED = 200 / 1000; // units per ms
  /** A player that walked evenly to the right up to this step. */
  const walker = (seq: number) => ball("p", seq * MOVE_STEP_MS * SPEED, 0, { isNpc: false, inputSeq: seq });

  it("move evenly, also when their steps reach the server unevenly", () => {
    const buf = new SnapshotBuffer();
    const perTick = [3, 3, 1, 5, 3, 0, 6, 2, 4, 3];
    let seq = 0;
    const xs: number[] = [];
    for (let tick = 0; tick < 200; tick++) {
      buf.push(tick * 50, [walker(seq)]);
      seq += perTick[tick % perTick.length];
      // Shown one tick later, so the state after it is there.
      if (tick > 60) for (const part of [0, 10, 20, 30, 40]) xs.push(buf.sample((tick - 1) * 50 + part)[0].x);
    }
    const moved = xs.slice(1).map((x, i) => x - xs[i]);
    expect(Math.min(...moved)).toBeGreaterThan(10 * SPEED * 0.8);
    expect(Math.max(...moved)).toBeLessThan(10 * SPEED * 1.2);
  });

  it("stand where they are when no steps come, and start again after dying", () => {
    const buf = new SnapshotBuffer();
    buf.push(0, [walker(90)]);
    for (let t = 50; t <= 1000; t += 50) buf.push(t, [walker(93)]);
    expect(buf.sample(1000)[0].x).toBeCloseTo(walker(93).x);
    buf.push(1050, [walker(1)]);
    expect(buf.sample(1050)[0].x).toBeCloseTo(walker(1).x);
  });
});
