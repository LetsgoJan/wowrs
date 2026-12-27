import { describe, expect, it } from "vitest";
import { reliefOnly } from "./materials";

describe("the material of the scenery", () => {
  it("keeps the light and dark of the terrain, and not its color", () => {
    const pixels = new Uint8ClampedArray([90, 150, 20, 255, 20, 50, 200, 255, 0, 100, 0, 255]);
    reliefOnly(pixels);
    expect([...pixels.slice(0, 3)]).toEqual([255, 255, 255]); // lighter than the rest
    expect([...pixels.slice(4, 7)]).toEqual([0, 0, 0]); // darker
    expect(pixels[3]).toBeCloseTo(pixels[7], -1);
    expect(pixels[11]).toBe(0); // as light as all together: nothing goes over the color
  });
});
