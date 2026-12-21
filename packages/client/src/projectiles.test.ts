import { describe, expect, it } from "vitest";
import type { ProjectileShot } from "@wowrs/shared";
import { ProjectileView } from "./projectiles";

const shot = (id: number, more: Partial<ProjectileShot> = {}): ProjectileShot => ({
  id, style: "magic", element: "ice", x: 0, y: 0, dx: 1, dy: 0, firedAt: 1000, reach: 200, ...more,
});

describe("the projectiles as the client knows them", () => {
  it("are where they fly, until their reach or until they hit", () => {
    const view = new ProjectileView();
    view.receive(1000, [shot(1), shot(2, { y: 50 })], []);
    expect(view.visible(1500)).toEqual([
      { x: 150, y: 0, dx: 1, dy: 0, style: "magic", element: "ice" },
      { x: 150, y: 50, dx: 1, dy: 0, style: "magic", element: "ice" },
    ]);
    view.receive(1600, [], [{ id: 2, time: 1550 }]);
    expect(view.visible(1600).map((p) => p.y)).toEqual([0]);
    expect(view.visible(1000 + (200 / 300) * 1000 + 1)).toEqual([]); // past its reach
  });

  it("are gone where they leave the terrain of their shooter, unless they hit someone there (a sea monster)", () => {
    const view = new ProjectileView();
    // magic flies 300 a second: it leaves the terrain at 1000 + 1000 * 60 / 300 = 1200.
    view.receive(1000, [shot(1, { floorReach: 60 }), shot(2, { y: 50, floorReach: 60 })], [{ id: 2, time: 1400 }]);
    expect(view.visible(1100).map((p) => p.y)).toEqual([0, 50]);
    expect(view.visible(1300).map((p) => p.y)).toEqual([50]);
  });

  it("forget old ones, and ends of projectiles they never saw", () => {
    const view = new ProjectileView();
    view.receive(1000, [shot(1)], [{ id: 9, time: 1000 }]);
    view.receive(10_000, [], []);
    expect(view.visible(1100)).toEqual([]);
  });
});
