import { describe, it, expect } from "vitest";
import { INTERIOR_IDS, MAPS } from "@prymoris/shared";
import { ViewZoom } from "./viewZoom";

const NOTCH = 100;

/** The time of the last frame: it only goes forward, as in the game. */
let now = 0;

/** The zoom in the town after the view has glided to it. */
function settled(zoom: ViewZoom): number {
  zoom.update((now += 16));
  zoom.update((now += 10_000));
  return zoom.on(MAPS.town);
}

describe("ViewZoom", () => {
  it("starts at the normal view on the big maps and at 2 times inside the houses", () => {
    const zoom = new ViewZoom();
    expect(zoom.on(MAPS.town)).toBe(1);
    expect(zoom.on(MAPS.frelyord)).toBe(1);
    for (const id of INTERIOR_IDS) expect(zoom.on(MAPS[id])).toBe(2);
  });

  it("zooms in when the wheel turns up and back out when it turns down", () => {
    const zoom = new ViewZoom();
    zoom.wheel(MAPS.town, -2 * NOTCH);
    const closer = settled(zoom);
    expect(closer).toBeGreaterThan(1);
    expect(closer).toBeLessThan(3);
    zoom.wheel(MAPS.town, NOTCH);
    expect(settled(zoom)).toBeLessThan(closer);
  });

  it("never goes further out than the normal view or further in than 3 times", () => {
    const zoom = new ViewZoom();
    zoom.wheel(MAPS.town, 50 * NOTCH);
    expect(settled(zoom)).toBe(1);
    zoom.wheel(MAPS.town, -50 * NOTCH);
    expect(settled(zoom)).toBe(3);
    // Turning past the end is not remembered: one notch back works right away.
    zoom.wheel(MAPS.town, NOTCH);
    expect(settled(zoom)).toBeLessThan(3);
  });

  it("does nothing inside a house, and keeps the chosen zoom for outside", () => {
    const zoom = new ViewZoom();
    zoom.wheel(MAPS.town, -2 * NOTCH);
    const outside = settled(zoom);
    for (const id of INTERIOR_IDS) {
      zoom.wheel(MAPS[id], 5 * NOTCH);
      zoom.wheel(MAPS[id], -NOTCH);
      expect(zoom.on(MAPS[id])).toBe(2);
    }
    expect(settled(zoom)).toBe(outside);
  });

  it("glides to the new zoom", () => {
    const zoom = new ViewZoom();
    zoom.update(0);
    zoom.wheel(MAPS.town, -50 * NOTCH);
    zoom.update(16);
    const first = zoom.on(MAPS.town);
    expect(first).toBeGreaterThan(1);
    expect(first).toBeLessThan(3);
    zoom.update(32);
    expect(zoom.on(MAPS.town)).toBeGreaterThan(first);
  });

  it("zooms out by itself on a small screen, also inside the houses, and in from there", () => {
    const zoom = new ViewZoom();
    zoom.fit({ width: 844, height: 270 });
    expect(settled(zoom)).toBe(0.5);
    for (const id of INTERIOR_IDS) expect(zoom.on(MAPS[id])).toBe(1);
    zoom.wheel(MAPS.town, -50 * NOTCH);
    expect(settled(zoom)).toBe(1.5);
    zoom.fit({ width: 1920, height: 1080 });
    expect(settled(zoom)).toBe(3);
  });

  it("zooms with two fingers within the same limits, not inside a house", () => {
    const zoom = new ViewZoom();
    zoom.zoomBy(MAPS[INTERIOR_IDS[0]], 2);
    expect(settled(zoom)).toBe(1);
    zoom.zoomBy(MAPS.town, 2);
    expect(settled(zoom)).toBe(2);
    zoom.zoomBy(MAPS.town, 0.1);
    expect(settled(zoom)).toBe(1);
  });

  it("understands a wheel that counts in lines", () => {
    const [pixels, lines] = [new ViewZoom(), new ViewZoom()];
    pixels.wheel(MAPS.town, -99);
    lines.wheel(MAPS.town, -3, 1);
    expect(settled(lines)).toBeCloseTo(settled(pixels));
  });
});
