import { describe, expect, it } from "vitest";
import { parseMap } from "./map";
import { clearShot, projectileEndTime, projectileHitTime, projectilePosition, type ProjectileShot } from "./projectiles";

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

  it("have a clear shot only when nothing stops them before they touch the target, and it is in range", () => {
    // 30 tiles of grass with one tile of rock in the middle (x 150-159).
    const rows = Array.from({ length: 5 }, (_, y) => (y === 2 ? "g".repeat(15) + "r" + "g".repeat(14) : y === 4 ? "P" + "g".repeat(29) : "g".repeat(30)));
    const map = parseMap(30, 5, rows.join(""));
    const shooter = { x: 50, y: 25, radius: 10 };
    expect(clearShot(map, [], shooter, { x: 120, y: 25, radius: 10 }, 260, 3)).toBe(true);
    expect(clearShot(map, [], shooter, { x: 250, y: 25, radius: 10 }, 260, 3)).toBe(false); // the rock is in the way
    expect(clearShot(map, [], shooter, { x: 250, y: 5, radius: 10 }, 260, 3)).toBe(true); // past it
    expect(clearShot(map, [], shooter, { x: 290, y: 5, radius: 10 }, 200, 3)).toBe(false); // out of range
    // A round obstacle beside the line: in the way when the projectile is too wide to pass it.
    const post = { x: 90, y: 38, radius: 10 };
    expect(clearShot(map, [post], shooter, { x: 130, y: 25, radius: 10 }, 260, 2)).toBe(true);
    expect(clearShot(map, [post], shooter, { x: 130, y: 25, radius: 10 }, 260, 4)).toBe(false);
  });
});
