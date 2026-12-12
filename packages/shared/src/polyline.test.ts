import { describe, it, expect } from "vitest";
import { nearestOnPolyline, pointAlong, polylineLength } from "./polyline";

// An L: 100 to the right, then 50 down.
const L = [
  { x: 0, y: 0 },
  { x: 100, y: 0 },
  { x: 100, y: 50 },
];

describe("polyline", () => {
  it("length and points along it", () => {
    expect(polylineLength(L)).toBe(150);
    expect(pointAlong(L, 40)).toEqual({ x: 40, y: 0 });
    expect(pointAlong(L, 120)).toEqual({ x: 100, y: 20 });
    expect(pointAlong(L, 999)).toEqual({ x: 100, y: 50 });
  });

  it("the nearest point, also only up to a distance along it", () => {
    expect(nearestOnPolyline(L, { x: 50, y: 10 })).toEqual({ along: 50, distance: 10 });
    expect(nearestOnPolyline(L, { x: 110, y: 30 })).toEqual({ along: 130, distance: 10 });
    const limited = nearestOnPolyline(L, { x: 110, y: 30 }, 60);
    expect(limited.along).toBe(60);
    expect(limited.distance).toBeCloseTo(Math.hypot(50, 30));
  });
});
