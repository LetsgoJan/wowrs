import { describe, it, expect } from "vitest";
import { DEFAULT_PLAYER_STATS, perElement, type PlayerState } from "@wowrs/shared";
import { SnapshotBuffer } from "./interpolation";

function player(id: string, x: number, y: number, extra: Partial<PlayerState> = {}): PlayerState {
  return { ...DEFAULT_PLAYER_STATS, id, name: id, x, y, element: "fire", isNpc: false, health: 100, elementLevels: perElement(1), totalLevel: 7, inCombat: false, ...extra };
}

describe("SnapshotBuffer", () => {
  it("returns nothing without snapshots", () => {
    expect(new SnapshotBuffer().sample(0)).toEqual([]);
  });

  it("interpolates the position between two snapshots", () => {
    const buf = new SnapshotBuffer();
    buf.push(0, [player("a", 0, 100)]);
    buf.push(50, [player("a", 10, 80)]);
    expect(buf.sample(25)[0]).toMatchObject({ x: 5, y: 90 });
    expect(buf.sample(40)[0]).toMatchObject({ x: 8, y: 84 });
  });

  it("uses the oldest snapshot before the range", () => {
    const buf = new SnapshotBuffer();
    buf.push(100, [player("a", 0, 0)]);
    buf.push(150, [player("a", 10, 0)]);
    expect(buf.sample(50)[0].x).toBe(0);
  });

  it("stays at the latest snapshot after the range (no extrapolation)", () => {
    const buf = new SnapshotBuffer();
    buf.push(0, [player("a", 0, 0)]);
    buf.push(50, [player("a", 10, 0)]);
    expect(buf.sample(500)[0].x).toBe(10);
  });

  it("advances to the right pair with multiple snapshots", () => {
    const buf = new SnapshotBuffer();
    buf.push(0, [player("a", 0, 0)]);
    buf.push(50, [player("a", 10, 0)]);
    buf.push(100, [player("a", 30, 0)]);
    expect(buf.sample(75)[0].x).toBe(20);
  });

  it("places a new player directly and drops players that left", () => {
    const buf = new SnapshotBuffer();
    buf.push(0, [player("a", 0, 0), player("gone", 5, 5)]);
    buf.push(50, [player("a", 10, 0), player("new", 300, 300)]);
    const result = buf.sample(25);
    expect(result.map((p) => p.id)).toEqual(["a", "new"]);
    expect(result[1]).toMatchObject({ x: 300, y: 300 });
  });

  it("takes element and name from the newest snapshot", () => {
    const buf = new SnapshotBuffer();
    buf.push(0, [player("a", 0, 0, { element: "fire" })]);
    buf.push(50, [player("a", 10, 0, { element: "ice" })]);
    expect(buf.sample(25)[0].element).toBe("ice");
  });

  it("interpolates health", () => {
    const buf = new SnapshotBuffer();
    buf.push(0, [player("a", 0, 0, { health: 50 })]);
    buf.push(50, [player("a", 0, 0, { health: 60 })]);
    expect(buf.sample(25)[0].health).toBe(55);
  });

  it("is empty after clear", () => {
    const buf = new SnapshotBuffer();
    buf.push(0, [player("a", 0, 0)]);
    buf.clear();
    expect(buf.sample(0)).toEqual([]);
  });
});
