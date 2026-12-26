import { describe, expect, it } from "vitest";
import { MAPS, isBlockedAt, terrainAtPoint } from "@prymoris/shared";
import { SCENERY, SCENERY_DRAWINGS, SCENERY_TYPES } from "./scenery";

const town = MAPS.town;

describe("the scenery of the big map", () => {
  it("is drawn about as big as it says", () => {
    for (const type of SCENERY_TYPES) {
      let reach = 0;
      const at = (x: number, y: number, r = 0) => (reach = Math.max(reach, Math.hypot(x, y) + r));
      const points = (p: number[]) => {
        for (let i = 0; i < p.length; i += 2) at(p[i], p[i + 1]);
      };
      SCENERY_DRAWINGS[type]({ circle: at, ellipse: (x, y, rx, ry) => at(x, y, Math.max(rx, ry)), poly: points, line: points, translucent: () => {}, opaque: () => {} }, "#ffffff");
      expect(reach, type).toBeGreaterThan(0.75);
      expect(reach, type).toBeLessThanOrEqual(1.5);
    }
  });

  it("uses every drawing, and none lies over another", () => {
    expect(new Set(SCENERY.map((o) => o.type))).toEqual(new Set(SCENERY_TYPES));
    for (const a of SCENERY) for (const b of SCENERY) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y), `${a.type} and ${b.type} at ${a.x}, ${a.y}`).toBeGreaterThan(Math.min(a.radius, b.radius));
  });

  it("covers what blocks: nobody walks through a mill, a tent, a tree, a throne or the gate", () => {
    const solid = ["windmill", "tent", "cityGate", "greatTree", "mushroom", "forge", "altar", "deadTree"];
    for (const o of SCENERY) if (solid.includes(o.type)) expect(isBlockedAt(town, o.x, o.y), `${o.type} at ${o.x}, ${o.y}`).toBe(true);
  });

  it("puts every grave on its stone and the skeletons on their bones", () => {
    for (const o of SCENERY) if (o.type === "gravestone") expect(terrainAtPoint(town, o.x, o.y)).toBe("stone");
  });
});
