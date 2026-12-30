import { describe, expect, it } from "vitest";
import type { ProjectileShot } from "@prymoris/shared";
import { ProjectileView, SHOOTING_MARGIN_MS } from "./projectiles";

const shot = (id: number, more: Partial<ProjectileShot> = {}): ProjectileShot => ({
  id, style: "magic", element: "ice", x: 0, y: 0, dx: 1, dy: 0, firedAt: 1000, reach: 200, ...more,
});

describe("the projectiles as the client knows them", () => {
  it("are where they fly, until their reach or until they hit", () => {
    const view = new ProjectileView();
    view.receive(1000, [shot(1), shot(2, { y: 50 })], []);
    expect(view.visible(1500)).toEqual([
      { x: 150, y: 0, dx: 1, dy: 0, from: { x: 0, y: 0 }, style: "magic", element: "ice" },
      { x: 150, y: 50, dx: 1, dy: 0, from: { x: 0, y: 50 }, style: "magic", element: "ice" },
    ]);
    view.receive(1600, [], [{ id: 2, time: 1550 }]);
    expect(view.visible(1600).map((p) => p.y)).toEqual([0]);
    expect(view.visible(1000 + (200 / 300) * 1000 + 1)).toEqual([]); // past its reach
  });

  it("tell which players shoot, and which way, by their last shot", () => {
    const view = new ProjectileView();
    view.receive(1300, [shot(1, { by: "a", style: "ranged" }), shot(2, { by: "a", style: "ranged", dx: 0, dy: 1, firedAt: 1250 }), shot(3)]);
    expect(view.shooters(999).size).toBe(0);
    expect([...view.shooters(1125)]).toEqual([["a", { angle: 0, progress: 0.5 }]]);
    expect(view.shooters(1250).get("a")).toEqual({ angle: Math.PI / 2, progress: 0 });
    expect(view.shooters(1500 + SHOOTING_MARGIN_MS).size).toBe(0);
  });

  it("forget old ones, and ends of projectiles they never saw", () => {
    const view = new ProjectileView();
    view.receive(1000, [shot(1)], [{ id: 9, time: 1000 }]);
    view.receive(10_000, [], []);
    expect(view.visible(1100)).toEqual([]);
  });
});
