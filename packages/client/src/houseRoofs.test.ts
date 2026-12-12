import { describe, it, expect } from "vitest";
import { TOWN_MAP } from "@wowrs/shared";
import { FACING_LIGHT, designRoof, housePlan, maximalRectangles, roofColor, roofHeightAt, type HouseRoof, type RoofChoice } from "./houseRoofs";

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
  return { ...r, chimneys: [], dormers: [], skylights: [], turret: null, moss: false };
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

  it("draws a flat roof with a stone parapet around gravel", () => {
    const r = roof(["####", "####", "####", "####"], { shape: "flat", material: "gravel" });
    expect(r.material).toBe("gravel");
    // The parapet is lighter than the gravel in the shade behind it.
    expect(brightness(r, 20, 1, 1)).toBeGreaterThan(brightness(r, 20, 4, 1));
  });

  it("draws a chimney with a dark flue", () => {
    const r = { ...roof(["######", "######", "######"], { shape: "gable", material: "clay" }), chimneys: [{ x0: 20, y0: 5, x1: 30, y1: 15, color: [140, 60, 40] as [number, number, number] }] };
    expect(brightness(r, 25, 10, 1)).toBeLessThan(100);
    expect(roofColor(r, 21, 7)).not.toEqual(roofColor(r, 25, 10));
  });
});

describe("housePlan of the starter town", () => {
  const plan = housePlan(TOWN_MAP);

  it("gives every house a roof, and every house tile its house", () => {
    expect(plan.roofs.length).toBeGreaterThan(10);
    TOWN_MAP.terrain.forEach((t, i) => expect(plan.labels[i] >= 0).toBe(t === "house"));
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
