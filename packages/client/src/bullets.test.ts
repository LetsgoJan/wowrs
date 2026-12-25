import { describe, it, expect } from "vitest";
import { BULLET_LIFETIME_MS, BULLET_SPEED, type BulletShot } from "@prymoris/shared";
import { BulletView } from "./bullets";

const shot: BulletShot = { id: 1, x: 0, y: 0, dx: 1, dy: 0, firedAt: 1000 };

describe("BulletView", () => {
  it("draws nothing before the first message", () => {
    expect(new BulletView().positions(5000)).toEqual([]);
  });

  it("works out where a bullet is", () => {
    const view = new BulletView();
    view.receive(1050, [shot], []);
    expect(view.positions(1500)).toEqual([{ x: BULLET_SPEED / 2, y: 0 }]);
    expect(view.positions(999)).toEqual([]); // not fired yet
    expect(view.positions(1000 + BULLET_LIFETIME_MS + 1)).toEqual([]); // out of range
  });

  it("removes a bullet from the moment it hit", () => {
    const view = new BulletView();
    view.receive(1050, [shot], []);
    view.receive(1400, [], [{ id: 1, time: 1300 }]);
    expect(view.positions(1299)).toHaveLength(1);
    expect(view.positions(1300)).toEqual([]);
  });

  it("does not keep the hits of bullets it never saw", () => {
    const view = new BulletView();
    view.receive(1400, [], [{ id: 1, time: 1300 }]);
    expect((view as unknown as { hitAt: Map<number, number> }).hitAt.size).toBe(0);
  });

  it("forgets old bullets and clears", () => {
    const view = new BulletView();
    view.receive(1050, [shot], []);
    view.receive(11_000, [], []);
    expect(view.positions(1500)).toEqual([]);
    view.receive(1050, [shot], []);
    view.clear();
    expect(view.positions(1500)).toEqual([]);
  });
});
