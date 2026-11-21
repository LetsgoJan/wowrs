import { describe, it, expect } from "vitest";
import { BULLET_LIFETIME_MS, BULLET_SPEED, type BulletShot } from "@wowrs/shared";
import { BulletView } from "./bullets";

const shot: BulletShot = { id: 1, x: 0, y: 0, dx: 1, dy: 0, firedAt: 1000 };

describe("BulletView", () => {
  it("draws nothing before the first message", () => {
    expect(new BulletView().positions(5000)).toEqual([]);
  });

  it("works out where a bullet is, translating client time to server time", () => {
    const view = new BulletView();
    view.receive(10_050, 1050, [shot], []); // client time is server time + 9000
    expect(view.positions(10_500)).toEqual([{ x: BULLET_SPEED / 2, y: 0 }]);
    expect(view.positions(9999)).toEqual([]); // not fired yet
    expect(view.positions(10_000 + BULLET_LIFETIME_MS + 1)).toEqual([]); // out of range
  });

  it("uses the smallest delay seen, so a late message does not shift the bullets", () => {
    const view = new BulletView();
    view.receive(10_050, 1050, [shot], []);
    view.receive(10_200, 1100, [], []); // arrived 100 ms late
    expect(view.serverTime(10_500)).toBe(1500);
  });

  it("removes a bullet from the moment it hit", () => {
    const view = new BulletView();
    view.receive(10_050, 1050, [shot], []);
    view.receive(10_400, 1400, [], [{ id: 1, time: 1300 }]);
    expect(view.positions(10_299)).toHaveLength(1);
    expect(view.positions(10_300)).toEqual([]);
  });

  it("forgets old bullets and clears", () => {
    const view = new BulletView();
    view.receive(10_050, 1050, [shot], []);
    view.receive(20_000, 11_000, [], []);
    view.clear();
    view.receive(20_000, 11_000, [], []);
    expect(view.positions(9000 + 1500)).toEqual([]);
  });
});
