import { describe, it, expect } from "vitest";
import { DEFAULT_PLAYER_STATS, type PlayerState } from "@wowrs/shared";
import { SnapshotBuffer } from "./interpolation";

function player(id: string, x: number, y: number, extra: Partial<PlayerState> = {}): PlayerState {
  return { ...DEFAULT_PLAYER_STATS, id, name: id, x, y, element: "vuur", isNpc: false, health: 100, totalLevel: 7, ...extra };
}

describe("SnapshotBuffer", () => {
  it("geeft niets zonder snapshots", () => {
    expect(new SnapshotBuffer().sample(0)).toEqual([]);
  });

  it("interpoleert de positie tussen twee snapshots", () => {
    const buf = new SnapshotBuffer();
    buf.push(0, [player("a", 0, 100)]);
    buf.push(50, [player("a", 10, 80)]);
    expect(buf.sample(25)[0]).toMatchObject({ x: 5, y: 90 });
    expect(buf.sample(40)[0]).toMatchObject({ x: 8, y: 84 });
  });

  it("gebruikt de oudste snapshot vóór het bereik", () => {
    const buf = new SnapshotBuffer();
    buf.push(100, [player("a", 0, 0)]);
    buf.push(150, [player("a", 10, 0)]);
    expect(buf.sample(50)[0].x).toBe(0);
  });

  it("blijft op de laatste snapshot staan na het bereik (geen extrapolatie)", () => {
    const buf = new SnapshotBuffer();
    buf.push(0, [player("a", 0, 0)]);
    buf.push(50, [player("a", 10, 0)]);
    expect(buf.sample(500)[0].x).toBe(10);
  });

  it("schuift door naar het juiste paar bij meerdere snapshots", () => {
    const buf = new SnapshotBuffer();
    buf.push(0, [player("a", 0, 0)]);
    buf.push(50, [player("a", 10, 0)]);
    buf.push(100, [player("a", 30, 0)]);
    expect(buf.sample(75)[0].x).toBe(20);
  });

  it("zet een nieuwe speler meteen op zijn plek en laat vertrokken spelers weg", () => {
    const buf = new SnapshotBuffer();
    buf.push(0, [player("a", 0, 0), player("weg", 5, 5)]);
    buf.push(50, [player("a", 10, 0), player("nieuw", 300, 300)]);
    const result = buf.sample(25);
    expect(result.map((p) => p.id)).toEqual(["a", "nieuw"]);
    expect(result[1]).toMatchObject({ x: 300, y: 300 });
  });

  it("neemt element en naam over uit de nieuwste snapshot", () => {
    const buf = new SnapshotBuffer();
    buf.push(0, [player("a", 0, 0, { element: "vuur" })]);
    buf.push(50, [player("a", 10, 0, { element: "ijs" })]);
    expect(buf.sample(25)[0].element).toBe("ijs");
  });

  it("interpoleert health", () => {
    const buf = new SnapshotBuffer();
    buf.push(0, [player("a", 0, 0, { health: 50 })]);
    buf.push(50, [player("a", 0, 0, { health: 60 })]);
    expect(buf.sample(25)[0].health).toBe(55);
  });

  it("is leeg na clear", () => {
    const buf = new SnapshotBuffer();
    buf.push(0, [player("a", 0, 0)]);
    buf.clear();
    expect(buf.sample(0)).toEqual([]);
  });
});
