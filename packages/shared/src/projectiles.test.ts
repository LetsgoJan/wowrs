import { describe, expect, it } from "vitest";
import { projectileEndTime, projectileHitTime, projectilePosition, type ProjectileShot } from "./projectiles";

const shot = (more: Partial<ProjectileShot> = {}): ProjectileShot => ({
  id: 1, style: "ranged", element: "fire", x: 0, y: 0, dx: 1, dy: 0, firedAt: 1000, reach: 300, ...more,
});

describe("projectiles", () => {
  it("fly at the speed of their style until their reach", () => {
    expect(projectilePosition(shot(), 1200)).toEqual({ x: 140, y: 0 }); // ranged: 700 a second
    expect(projectilePosition(shot({ style: "magic" }), 1200)).toEqual({ x: 60, y: 0 }); // magic: 300 a second
    expect(projectileEndTime(shot({ reach: 70 }))).toBeCloseTo(1100);
  });

  it("hit the ball they touch first, counting both radii", () => {
    // A ball of radius 10 at x = 113: a ranged projectile (radius 3) touches it at x = 100, after 1/7 s.
    expect(projectileHitTime(shot(), 1000, 2000, 113, 0, 10)).toBeCloseTo(1000 + (100 / 700) * 1000);
    expect(projectileHitTime(shot(), 1000, 2000, 113, 20, 10)).toBeNull(); // passes beside it
    expect(projectileHitTime(shot({ reach: 50 }), 1000, 2000, 113, 0, 10)).toBeNull(); // stops before it
  });
});
