import { describe, it, expect } from "vitest";
import { TILE_SIZE, parseMap } from "@wowrs/shared";
import { GRASS_BORDER_SHADE, GRASS_STYLES, grassBlades, grassColorer, hash2, isGrass, onGrassBorder } from "./grassTexture";
import { hexToRgb } from "./terrainChunks";
import { TERRAIN_DRAW_COLORS } from "./terrain";

describe("hash2", () => {
  it("is deterministic and in [0, 1)", () => {
    expect(hash2(3, 7, 1)).toBe(hash2(3, 7, 1));
    for (let i = 0; i < 1000; i++) {
      const h = hash2(i, i * 3, i % 5);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThan(1);
    }
  });

  it("differs per position and seed", () => {
    const values = new Set<number>();
    for (let x = 0; x < 20; x++) for (let y = 0; y < 20; y++) values.add(hash2(x, y, 0));
    expect(values.size).toBeGreaterThan(390);
    expect(hash2(1, 1, 0)).not.toBe(hash2(1, 1, 1));
  });

  it("is spread over the whole range", () => {
    let sum = 0;
    for (let i = 0; i < 10_000; i++) sum += hash2(i, 0, 0);
    expect(sum / 10_000).toBeCloseTo(0.5, 1);
  });
});

describe("isGrass", () => {
  it("is true for the three grass types only", () => {
    expect(["darkGrass", "grass", "lightGrass", "ground", "water", null].map((t) => isGrass(t as never))).toEqual([
      true, true, true, false, false, false,
    ]);
  });
});

describe("grassBlades", () => {
  it("stays inside the tile", () => {
    for (let t = 0; t < 200; t++) {
      for (const p of grassBlades(t, t * 7, 1)) {
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.x).toBeLessThan(TILE_SIZE);
        expect(p.y).toBeGreaterThanOrEqual(0);
        expect(p.y).toBeLessThan(TILE_SIZE);
      }
    }
  });

  it("makes a tuft of a 5 to 7 pixel main blade and a 3 to 4 pixel side blade in two shades", () => {
    for (let t = 0; t < 100; t++) {
      const tuft = grassBlades(t, 3, 1);
      const main = tuft.filter((p) => p.shade === tuft[0].shade);
      const side = tuft.filter((p) => p.shade !== tuft[0].shade);
      expect(main.length).toBeGreaterThanOrEqual(5);
      expect(main.length).toBeLessThanOrEqual(7);
      expect(side.length).toBeGreaterThanOrEqual(3);
      expect(side.length).toBeLessThanOrEqual(4);
      expect(new Set(tuft.map((p) => `${p.x},${p.y}`)).size).toBe(tuft.length); // no overlap
    }
  });

  it("only gives a tile a tuft with the given chance", () => {
    expect(grassBlades(1, 2, 0)).toEqual([]);
    let tufts = 0;
    for (let t = 0; t < 4000; t++) if (grassBlades(t, 11, 0.25).length > 0) tufts++;
    expect(tufts / 4000).toBeCloseTo(0.25, 1);
  });

  it("is the same every time, and differs per tile", () => {
    expect(grassBlades(4, 9, 1)).toEqual(grassBlades(4, 9, 1));
    expect(grassBlades(4, 9, 1)).not.toEqual(grassBlades(5, 9, 1));
  });
});

describe("grassColorer", () => {
  const map = parseMap(4, 1, "dalP"); // dark grass, grass, light grass, player spawn
  const colorer = grassColorer(TERRAIN_DRAW_COLORS);

  it("draws non-grass terrain flat", () => {
    const rocky = parseMap(2, 1, "rP");
    expect(colorer(rocky, 3, 3, 0, 0)).toEqual(hexToRgb(TERRAIN_DRAW_COLORS.rock));
  });

  it("varies grass only a little around its base color", () => {
    for (const [tileX, terrain] of [[0, "darkGrass"], [1, "grass"], [2, "lightGrass"]] as const) {
      const base = hexToRgb(TERRAIN_DRAW_COLORS[terrain]);
      const { light, dark, noise } = GRASS_STYLES[terrain];
      const allowed = [hexToRgb(light), hexToRgb(dark)];
      let varied = false;
      for (let y = 0; y < TILE_SIZE; y++) {
        for (let x = tileX * TILE_SIZE; x < (tileX + 1) * TILE_SIZE; x++) {
          const c = colorer(map, x, y, tileX, 0);
          if (allowed.some((a) => a.every((v, i) => v === c[i]))) continue; // a blade
          if (onGrassBorder(map, terrain, tileX, 0, x - tileX * TILE_SIZE, y)) continue; // tested separately
          for (let i = 0; i < 3; i++) {
            expect(Math.abs(c[i] - base[i])).toBeLessThanOrEqual(base[i] * noise * 1.5 + 1e-9);
          }
          if (c.some((v, i) => v !== base[i])) varied = true;
        }
      }
      expect(varied).toBe(true);
    }
  });

  it("darkens the pixels on both sides of a border between grass types", () => {
    // Tile 0 (dark grass) touches tile 1 (grass): x = 9 and x = 10 are on the border.
    for (const [x, tileX] of [[TILE_SIZE - 1, 0], [TILE_SIZE, 1]]) {
      const terrain = tileX === 0 ? "darkGrass" : "grass";
      for (let y = 0; y < TILE_SIZE; y++) {
        expect(onGrassBorder(map, terrain, tileX, 0, x - tileX * TILE_SIZE, y)).toBe(true);
      }
    }
    // Next to the border: not on it.
    expect(onGrassBorder(map, "darkGrass", 0, 0, TILE_SIZE - 2, 5)).toBe(false);
  });

  it("draws no border against non-grass terrain or the edge of the map", () => {
    const m = parseMap(3, 1, "dwP"); // dark grass next to water
    expect(onGrassBorder(m, "darkGrass", 0, 0, TILE_SIZE - 1, 5)).toBe(false);
    expect(onGrassBorder(m, "darkGrass", 0, 0, 0, 5)).toBe(false);
    // Same grass type on both sides: no border.
    const same = parseMap(3, 1, "ddP");
    expect(onGrassBorder(same, "darkGrass", 0, 0, TILE_SIZE - 1, 5)).toBe(false);
  });

  it("darkens border pixels by GRASS_BORDER_SHADE", () => {
    // Compare a border pixel of grass next to dark grass with the same pixel next to grass.
    const border = parseMap(3, 1, "adP");
    const inside = parseMap(3, 1, "aaP");
    const x = TILE_SIZE - 1;
    for (let y = 0; y < TILE_SIZE; y++) {
      const a = grassColorer(TERRAIN_DRAW_COLORS)(border, x, y, 0, 0);
      const b = grassColorer(TERRAIN_DRAW_COLORS)(inside, x, y, 0, 0);
      a.forEach((v, i) => expect(v).toBeCloseTo(b[i] * GRASS_BORDER_SHADE));
    }
  });

  it("draws the blades in the light and dark shades", () => {
    // Find a tile (in column 1) that has a tuft at the normal chance, on a field of grass
    // without borders (so no darkened edges).
    let tileY = 0;
    while (grassBlades(1, tileY, GRASS_STYLES.grass.tuftChance).length === 0) tileY++;
    const rows = Array.from({ length: tileY + 1 }, (_, y) => (y === tileY ? "aaP" : "aaa"));
    const field = parseMap(3, tileY + 1, rows.join(""));
    const blades = grassBlades(1, tileY, GRASS_STYLES.grass.tuftChance);
    for (const p of blades) {
      const expected = hexToRgb(p.shade === "light" ? GRASS_STYLES.grass.light : GRASS_STYLES.grass.dark);
      expect(colorer(field, TILE_SIZE + p.x, tileY * TILE_SIZE + p.y, 1, tileY)).toEqual(expected);
    }
  });
});
