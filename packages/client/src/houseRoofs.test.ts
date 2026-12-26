import { describe, it, expect } from "vitest";
import { TILE_SIZE, TOWN_MAP, parseMap } from "@prymoris/shared";
import { chunkPainter } from "./terrain";
import { chunkPixels, hexToRgb } from "./terrainChunks";
import { DOOR_STEP_COLOR, DOOR_STRIP, ENTRANCE_REACH, FACING_LIGHT, designRoof, entranceFor, housePlan, maximalRectangles, roofColor, roofHeightAt, type HouseRoof, type RoofChoice } from "./houseRoofs";

/** A set of tiles from rows of "#" (in) and "." (out), with its bounding box. */
function tiles(rows: string[]) {
  const inSet = (x: number, y: number) => rows[y]?.[x] === "#";
  return { inSet, box: { x0: 0, y0: 0, x1: rows[0].length - 1, y1: rows.length - 1 } };
}

const L_SHAPE = ["######", "######", "##....", "##...."];

function roof(rows: string[], choice: RoofChoice): HouseRoof {
  const { inSet, box } = tiles(rows);
  const r = designRoof(inSet, box, choice);
  // No details, so only the roof itself is tested.
  return { ...r, chimneys: [], dormers: [], entrances: [], skylights: [], turret: null, moss: false };
}

/** Average brightness (sum of channels) of a square of pixels. */
function brightness(r: HouseRoof, x: number, y: number, size = 6): number {
  let sum = 0;
  for (let dy = 0; dy < size; dy++) for (let dx = 0; dx < size; dx++) sum += roofColor(r, x + dx, y + dy).reduce((a, b) => a + b);
  return sum / (size * size);
}

describe("maximalRectangles", () => {
  it("finds the two overlapping rectangles of an L", () => {
    const { inSet, box } = tiles(L_SHAPE);
    expect(maximalRectangles(inSet, box)).toEqual([
      { x0: 0, y0: 0, x1: 5, y1: 1 },
      { x0: 0, y0: 0, x1: 1, y1: 3 },
    ]);
  });

  it("finds one rectangle for a rectangular set", () => {
    const { inSet, box } = tiles(["###", "###"]);
    expect(maximalRectangles(inSet, box)).toEqual([{ x0: 0, y0: 0, x1: 2, y1: 1 }]);
  });
});

describe("roofHeightAt", () => {
  const part = { x0: 0, y0: 0, x1: 100, y1: 40, axis: "x" as const };

  it("a hip roof rises from every edge", () => {
    expect(roofHeightAt("hip", [part], 2, 20)).toEqual({ h: 2, facing: "w" });
    expect(roofHeightAt("hip", [part], 98, 20)).toEqual({ h: 2, facing: "e" });
    expect(roofHeightAt("hip", [part], 50, 3)).toEqual({ h: 3, facing: "n" });
    expect(roofHeightAt("hip", [part], 50, 37)).toEqual({ h: 3, facing: "s" });
    expect(roofHeightAt("hip", [part], 50, 41)).toBeNull();
  });

  it("a gable roof rises only from its long sides", () => {
    expect(roofHeightAt("gable", [part], 2, 15)).toEqual({ h: 15, facing: "n" });
    expect(roofHeightAt("gable", [part], 98, 25)).toEqual({ h: 15, facing: "s" });
  });

  it("an L-shaped hip roof has a valley from the inner corner", () => {
    const r = roof(L_SHAPE, { shape: "hip", material: "clay" });
    // Just below and right of the inner corner (20, 20) the roof slopes down to the nearer edge.
    expect(roofHeightAt("hip", r.parts, 30, 17)?.facing).toBe("s");
    expect(roofHeightAt("hip", r.parts, 17, 30)?.facing).toBe("e");
    // In the corner square both arms are as high as in their middle.
    expect(roofHeightAt("hip", r.parts, 10, 10)?.h).toBe(10);
  });
});

describe("roofColor", () => {
  it("lights the faces of a hip roof from the upper left", () => {
    const r = roof(["############"].concat(Array(11).fill("############")), { shape: "hip", material: "slate" });
    const west = brightness(r, 10, 55);
    const north = brightness(r, 55, 10);
    const east = brightness(r, 104, 55);
    const south = brightness(r, 55, 104);
    expect(west).toBeGreaterThan(east);
    expect(north).toBeGreaterThan(south);
    expect(FACING_LIGHT.w).toBeGreaterThan(FACING_LIGHT.s);
  });

  it("draws a dark eaves line along the outside of the house", () => {
    const r = roof(["####", "####", "####"], { shape: "gable", material: "clay" });
    expect(brightness(r, 0, 12, 1)).toBeLessThan(brightness(r, 1, 12, 1));
  });

  it("draws a chimney with a dark flue", () => {
    const r = { ...roof(["######", "######", "######"], { shape: "gable", material: "clay" }), chimneys: [{ x0: 20, y0: 5, x1: 30, y1: 15, color: [140, 60, 40] as [number, number, number] }] };
    expect(brightness(r, 25, 10, 1)).toBeLessThan(100);
    expect(roofColor(r, 21, 7)).not.toEqual(roofColor(r, 25, 10));
  });
});

describe("housePlan of the starter town", () => {
  const plan = housePlan(TOWN_MAP);

  it("gives every house a roof, and every house and door tile its house", () => {
    expect(plan.roofs.length).toBeGreaterThan(10);
    const wrong = TOWN_MAP.terrain.filter((t, i) => plan.labels[i] >= 0 !== (t === "house" || t === "door"));
    expect(wrong).toEqual([]);
  });

  it("varies the shapes, materials and details of the roofs", () => {
    const shapes = new Set(plan.roofs.map((r) => r.shape));
    const materials = new Set(plan.roofs.map((r) => r.material));
    expect(shapes.size).toBeGreaterThanOrEqual(2);
    expect(materials.size).toBeGreaterThanOrEqual(3);
    expect(plan.roofs.some((r) => r.chimneys.length > 0)).toBe(true);
    expect(plan.roofs.some((r) => r.dormers.length > 0 || r.skylights.length > 0 || r.turret)).toBe(true);
  });

  it("keeps every detail on its house", () => {
    for (const r of plan.roofs) {
      for (const d of [...r.chimneys, ...r.dormers, ...r.skylights]) {
        expect(r.contains(d.x0, d.y0) && r.contains(d.x1 - 1, d.y1 - 1)).toBe(true);
      }
      if (r.turret) expect(r.contains(r.turret.cx, r.turret.cy)).toBe(true);
    }
  });

  it("designs the same roofs every time", () => {
    const { inSet, box } = tiles(L_SHAPE);
    const a = designRoof(inSet, box);
    const b = designRoof(inSet, box);
    expect([a.shape, a.material, a.color, a.chimneys]).toEqual([b.shape, b.material, b.color, b.chimneys]);
  });
});

describe("entrances", () => {
  const T = TILE_SIZE;

  it("puts an entrance roof over the door tiles, reaching into the house, with the door strip in front", () => {
    const e = entranceFor({ tiles: { x0: 10, y0: 40, x1: 40, y1: 50 }, facing: "s" });
    expect(e).toEqual({
      x0: 10, x1: 40, y0: 40 - ENTRANCE_REACH, y1: 50 - DOOR_STRIP, facing: "s",
      door: { x0: 10, x1: 40, y0: 50 - DOOR_STRIP, y1: 50 },
    });
    const w = entranceFor({ tiles: { x0: 0, y0: 10, x1: 10, y1: 40 }, facing: "w" });
    expect(w.door).toEqual({ x0: 0, x1: DOOR_STRIP, y0: 10, y1: 40 });
    expect([w.x0, w.x1]).toEqual([DOOR_STRIP, 10 + ENTRANCE_REACH]);
  });

  it("gives every door of a house an entrance facing away from the house", () => {
    const m = parseMap(5, 5, ["aaaaa", "a###a", "a###a", "a+++a", "Paaaa"].join(""));
    const { roofs, labels } = housePlan(m);
    expect(roofs).toHaveLength(1);
    expect(roofs[0].entrances.map((e) => e.facing)).toEqual(["s"]);
    expect(labels[3 * 5 + 2]).toBe(0); // the door tile belongs to the house
  });

  it("draws the door tiles as the entrance roof in the house's material, with a stone step at the front", () => {
    const m = parseMap(5, 5, ["aaaaa", "a###a", "a###a", "a+++a", "Paaaa"].join(""));
    const roof = housePlan(m).roofs[0];
    const chunk = chunkPixels(m, 0, 0, chunkPainter);
    const at = (x: number, y: number) => {
      const i = (y * chunk.width + x) * 4;
      return [chunk.pixels[i], chunk.pixels[i + 1], chunk.pixels[i + 2]];
    };
    // Under the entrance roof: the same color as roofColor gives for the entrance.
    const expected = roofColor(roof, 2 * T + 3, 3 * T + 2);
    at(2 * T + 3, 3 * T + 2).forEach((c, k) => expect(Math.abs(c - expected[k])).toBeLessThan(1));
    // The outermost row is the stone step: grey, near the step color.
    const step = at(2 * T + 3, 4 * T - 1);
    const stone = hexToRgb(DOOR_STEP_COLOR);
    for (let k = 0; k < 3; k++) expect(Math.abs(step[k] - stone[k])).toBeLessThan(20);
  });

  it("gives every door in the starter town an entrance on its house", () => {
    const { roofs } = housePlan(TOWN_MAP);
    const doorGroups = 31; // 16 town houses, the back door of the barracks, the woodcutter's hut, 5 houses in the fishing village, 4 huts of the pirates, 3 huts in the lumber camp and the house in the starting zone
    expect(roofs.reduce((n, r) => n + r.entrances.length, 0)).toBe(doorGroups);
    expect(roofs.every((r) => r.shape === "hip" || r.shape === "gable")).toBe(true);
  });
});
