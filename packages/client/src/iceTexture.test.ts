import { describe, it, expect } from "vitest";
import { hexToRgb } from "./terrainChunks";
import { ICE_COLOR, iceColor, isIceCrack } from "./iceTexture";

describe("frozen lake", () => {
  const area = Array.from({ length: 300 * 300 }, (_, i) => [i % 300, Math.floor(i / 300)] as const);

  it("is pale blue ice, bluer than it is red", () => {
    const [r, g, b] = hexToRgb(ICE_COLOR);
    expect(b).toBeGreaterThan(r);
    expect(g).toBeGreaterThan(r);
    for (const [x, y] of area.filter((_, i) => i % 997 === 0)) {
      const [cr, , cb] = iceColor(x, y);
      expect(cb).toBeGreaterThan(cr);
    }
  });

  it("has thin cracks: a small part of the ice, darker than the ice around them", () => {
    const cracks = area.filter(([x, y]) => isIceCrack(x, y));
    expect(cracks.length).toBeGreaterThan(area.length * 0.005);
    expect(cracks.length).toBeLessThan(area.length * 0.1);
    const [x, y] = cracks[0];
    expect(iceColor(x, y)[2]).toBeLessThan(hexToRgb(ICE_COLOR)[2]);
  });
});
