import { describe, it, expect } from "vitest";
import { ELEMENT_COLORS, MARKERS, TILE_SIZE, parseMap } from "@wowrs/shared";
import { ALTAR_COLORS, TERRAIN_DRAW_COLORS, terrainPixels, visibleTiles } from "./terrain";
import { hexToRgb } from "./terrainChunks";
import { WATER_DEEP_COLOR } from "./waterTexture";

// 3 x 2 tiles: water, ground, rock / dark grass, the player spawn, dark grass.
const map = parseMap(3, 2, "wgrdPd");

describe("terrainPixels", () => {
  it("gives every tile the color of its terrain, fully opaque", () => {
    const px = terrainPixels(map);
    const at = (i: number) => [...px.slice(i * 4, i * 4 + 4)];
    expect(at(0)).toEqual([...hexToRgb(WATER_DEEP_COLOR), 255]); // water, in its deep color
    expect(at(1)).toEqual([...hexToRgb(TERRAIN_DRAW_COLORS.ground), 255]); // ground, in its draw color
    expect(at(2)).toEqual([0x8a, 0x85, 0x80, 255]); // rock, drawn light grey
    expect(at(4)).toEqual([0x2e, 0x5a, 0x2b, 255]); // player spawn looks like the dark grass around it
  });
});

describe("visibleTiles", () => {
  const big = parseMap(100, 100, "g".repeat(100 * 100 - 1) + "P");

  it("covers the screen around the camera", () => {
    expect(visibleTiles(big, 500, 400, 200, 100)).toEqual({ x: 40, y: 35, width: 20, height: 10 });
  });

  it("rounds outwards to whole tiles", () => {
    expect(visibleTiles(big, 505, 405, 200, 100)).toEqual({ x: 40, y: 35, width: 21, height: 11 });
  });

  it("stays inside the map", () => {
    expect(visibleTiles(big, 0, 0, 200, 100)).toEqual({ x: 0, y: 0, width: 10, height: 5 });
    const end = 100 * TILE_SIZE;
    expect(visibleTiles(big, end, end, 200, 100)).toEqual({ x: 90, y: 95, width: 10, height: 5 });
    expect(visibleTiles(big, -5000, 0, 200, 100).width).toBe(0);
  });
});

describe("ALTAR_COLORS", () => {
  it("has a color for every altar, the element altars in their element's color", () => {
    const altars = MARKERS.filter((m) => m.endsWith("Altar"));
    expect(altars.sort()).toEqual(["earthAltar", "fireAltar", "iceAltar", "lavaAltar", "natureAltar", "steamAltar", "waterAltar"]);
    for (const a of altars) expect(ALTAR_COLORS[a]).toBeDefined();
    expect(ALTAR_COLORS.fireAltar).toBe(ELEMENT_COLORS.fire);
    expect(ALTAR_COLORS.lavaAltar).toBe(ELEMENT_COLORS.lava);
    expect(ALTAR_COLORS.steamAltar).toBe(ELEMENT_COLORS.steam);
    expect(ALTAR_COLORS.iceAltar).toBe(ELEMENT_COLORS.ice);
    expect(ALTAR_COLORS.waterAltar).toBe(ELEMENT_COLORS.water);
    expect(ALTAR_COLORS.earthAltar).toBe(ELEMENT_COLORS.earth);
  });
});
