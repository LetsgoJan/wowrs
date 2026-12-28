import { describe, expect, it } from "vitest";
import { ARENA_MIDDLE, insideArena } from "./arenas";
import { WIRE_POSTS, crossBonus, crosses, gapAt, gapWidth, mostBonus, onWire, openCircle, webBonus, wireLength, type Wire } from "./wire";

/** Three wires close together in a corner, and three across the whole arena. */
const CORNER: Wire[] = [[0, 7], [7, 8], [8, 0]];
const WIDE: Wire[] = [[0, 9], [9, 6], [6, 8]];
const worth = (wires: Wire[]) => webBonus(openCircle(wires).r, wires.length);

describe("the web of the Living Wire", () => {
  it("has posts that a player can reach", () => {
    for (const { x, y } of WIRE_POSTS) expect(insideArena("wire", x, y, 24)).toEqual({ x, y });
  });

  it("is worth more when it is in the way more, and nothing in a corner", () => {
    expect(worth(CORNER)).toBe(0);
    expect(worth(WIDE)).toBeGreaterThan(20);
    const more: Wire[] = [...WIDE, [8, 2], [2, 5], [5, 7]];
    expect(worth(more)).toBeGreaterThan(worth(WIDE));
    for (const wires of [3, 6, 9]) expect(webBonus(0, wires)).toBe(mostBonus(wires));
  });

  it("has a gap in every wire that runs along it, always as fast", () => {
    const wire: Wire = [0, 9];
    const length = wireLength(wire);
    const start = gapAt(wire, 0, 0);
    expect((gapAt(wire, 0, 85) - start) * length).toBeCloseTo(85);
    const on = (u: number) => ({ x: WIRE_POSTS[0].x + (WIRE_POSTS[9].x - WIRE_POSTS[0].x) * u, y: WIRE_POSTS[0].y + (WIRE_POSTS[9].y - WIRE_POSTS[0].y) * u });
    const far = length / 2;
    expect(onWire(wire, 0, far, gapWidth(3), on(0.5), 7)).toBe(false);
    expect(onWire(wire, 0, far, gapWidth(3), on(0.8), 7)).toBe(true);
    expect(onWire(wire, 0, far, gapWidth(3), { x: on(0.8).x, y: on(0.8).y + 40 }, 7)).toBe(false);
  });

  it("charges what flies across it, at most three times", () => {
    const [left, right] = [{ x: ARENA_MIDDLE.x - 330, y: ARENA_MIDDLE.y + 60 }, { x: ARENA_MIDDLE.x + 330, y: ARENA_MIDDLE.y + 20 }];
    expect(crosses([1, 5], left, right)).toBe(true);
    expect(crosses([0, 1], left, right)).toBe(false);
    expect(crossBonus([[1, 5]], left, right)).toBe(15);
    expect(crossBonus([[1, 5], [0, 6], [2, 4], [0, 5], [1, 6]], left, right)).toBe(45);
  });
});
