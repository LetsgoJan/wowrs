import { describe, it, expect } from "vitest";
import { WALL_SIGHT } from "@prymoris/shared";
import { wallPieces } from "./battleWall";

const bounds = { left: 1000, top: 2000, right: 3000, bottom: 4000 };
const at = (x: number, y: number) => wallPieces({ x, y, radius: 10 }, bounds);
const strongest = (x: number, y: number) => Math.max(...at(x, y).map((p) => p.alpha));

describe("the wall around a private battle", () => {
  it("does not show away from it", () => {
    expect(at(2000, 3000)).toEqual([]);
    expect(at(1000 + 10 + WALL_SIGHT, 3000)).toEqual([]);
  });

  it("shows next to the player, stronger when it is nearer", () => {
    expect(at(1050, 3000).every((p) => p.x === 1000 && p.upright && Math.abs(p.y - 3000) <= 130)).toBe(true);
    expect(strongest(1010, 3000)).toBeCloseTo(1);
    expect(strongest(1050, 3000)).toBeCloseTo(0.5);
  });

  it("shows two sides in a corner, and nothing past the corner", () => {
    const corner = at(2980, 3980);
    expect(new Set(corner.map((p) => p.upright)).size).toBe(2);
    expect(corner.every((p) => p.x <= 3000 && p.y <= 4000)).toBe(true);
  });
});
