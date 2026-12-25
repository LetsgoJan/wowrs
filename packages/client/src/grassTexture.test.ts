import { describe, it, expect } from "vitest";
import { TILE_SIZE, parseMap, type GameMap } from "@prymoris/shared";
import {
  GRASS_BORDER_SHADE,
  GRASS_STYLES,
  TUFT_CELL,
  drawGrassBorders,
  drawGrassTufts,
  grassPainter,
  grassTuft,
  hash2,
  isGrass,
  onGrassBorder,
} from "./grassTexture";
import { chunkPixels, hexToRgb, type Rgb, type TilePainter } from "./terrainChunks";
import { TERRAIN_DRAW_COLORS } from "./terrain";

/** Paints a (small) map as one chunk and returns the color of world pixel (x, y). */
function colorAt(painter: TilePainter, map: GameMap, x: number, y: number): Rgb {
  const chunk = chunkPixels(map, 0, 0, painter);
  const i = (y * chunk.width + x) * 4;
  return [chunk.pixels[i], chunk.pixels[i + 1], chunk.pixels[i + 2]];
}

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

describe("grassTuft", () => {
  const tufts = Array.from({ length: 200 }, (_, i) => ({ cx: i % 20, cy: Math.floor(i / 20), tuft: grassTuft(i % 20, Math.floor(i / 20), 1)! }));

  it("has its foot in the lower part of its cell", () => {
    for (const { cx, cy, tuft } of tufts) {
      expect(tuft.baseX).toBeGreaterThanOrEqual(cx * TUFT_CELL);
      expect(tuft.baseX).toBeLessThan((cx + 1) * TUFT_CELL);
      expect(tuft.baseY).toBeGreaterThanOrEqual(cy * TUFT_CELL + 35);
      expect(tuft.baseY).toBeLessThan((cy + 1) * TUFT_CELL);
    }
  });

  it("is 25 to 35 pixels tall and grows up from its foot", () => {
    for (const { tuft } of tufts) {
      const ys = tuft.pixels.map((p) => p.y);
      expect(Math.max(...ys)).toBe(tuft.baseY);
      const height = tuft.baseY - Math.min(...ys) + 1;
      expect(height).toBeGreaterThanOrEqual(25);
      expect(height).toBeLessThanOrEqual(35);
      for (const p of tuft.pixels) expect(Math.abs(p.x - tuft.baseX)).toBeLessThanOrEqual(20);
    }
  });

  it("has a main blade 3 pixels wide at the foot, in a light or dark shade", () => {
    for (const { tuft } of tufts) {
      const foot = tuft.pixels.filter((p) => p.y === tuft.baseY).map((p) => p.x);
      for (const x of [tuft.baseX - 1, tuft.baseX, tuft.baseX + 1]) expect(foot).toContain(x);
      expect(new Set(tuft.pixels.map((p) => `${p.x},${p.y}`)).size).toBe(tuft.pixels.length); // no duplicates
    }
  });

  it("only gives a cell a tuft with the given chance", () => {
    expect(grassTuft(1, 2, 0)).toBeNull();
    let count = 0;
    for (let i = 0; i < 4000; i++) if (grassTuft(i, 11, 0.25)) count++;
    expect(count / 4000).toBeCloseTo(0.25, 1);
  });

  it("is the same every time, and differs per cell", () => {
    expect(grassTuft(4, 9, 1)).toEqual(grassTuft(4, 9, 1));
    expect(grassTuft(4, 9, 1)).not.toEqual(grassTuft(5, 9, 1));
  });
});

describe("grassPainter", () => {
  const map = parseMap(4, 1, "dalP"); // dark grass, grass, light grass, player spawn
  const painter = grassPainter(TERRAIN_DRAW_COLORS);

  it("draws non-grass terrain flat", () => {
    const rocky = parseMap(2, 1, "rP");
    expect(colorAt(painter, rocky, 3, 3)).toEqual(hexToRgb(TERRAIN_DRAW_COLORS.rock));
  });

  it("varies grass only a little around its base color", () => {
    for (const [tileX, terrain] of [[0, "darkGrass"], [1, "grass"], [2, "lightGrass"]] as const) {
      const base = hexToRgb(TERRAIN_DRAW_COLORS[terrain]);
      const { noise } = GRASS_STYLES[terrain];
      let varied = false;
      for (let y = 0; y < TILE_SIZE; y++) {
        for (let x = tileX * TILE_SIZE; x < (tileX + 1) * TILE_SIZE; x++) {
          const c = colorAt(painter, map, x, y);
          for (let i = 0; i < 3; i++) {
            expect(Math.abs(c[i] - base[i])).toBeLessThanOrEqual(base[i] * noise * 1.5 + 1e-9);
          }
          if (c.some((v, i) => v !== base[i])) varied = true;
        }
      }
      expect(varied).toBe(true);
    }
  });
});

describe("grass borders", () => {
  const painter = grassPainter(TERRAIN_DRAW_COLORS);
  const map = parseMap(4, 1, "dalP"); // dark grass, grass, light grass, player spawn

  it("lie on both sides of a border between grass types", () => {
    // Tile 0 (dark grass) touches tile 1 (grass): x = 9 and x = 10 are on the border.
    for (const x of [TILE_SIZE - 1, TILE_SIZE]) {
      for (let y = 0; y < TILE_SIZE; y++) expect(onGrassBorder(map, x, y)).toBe(true);
    }
    // Next to the border: not on it.
    expect(onGrassBorder(map, TILE_SIZE - 2, 5)).toBe(false);
  });

  it("are not drawn against non-grass terrain, the edge of the map or the same grass type", () => {
    const m = parseMap(3, 1, "dwP"); // dark grass next to water
    expect(onGrassBorder(m, TILE_SIZE - 1, 5)).toBe(false);
    expect(onGrassBorder(m, 0, 5)).toBe(false);
    const same = parseMap(3, 1, "ddP");
    expect(onGrassBorder(same, TILE_SIZE - 1, 5)).toBe(false);
  });

  it("follow the diagonal edge where tiles are connected diagonally", () => {
    // A staircase of grass against light grass becomes one diagonal edge, through the middle of
    // the top of tile (2, 1) and the middle of the bottom of tile (3, 1): the pixels with
    // x - y = 15 and less are grass, so x - y = 14 and 15 are on the border.
    const stairs = parseMap(5, 3, "aalll" + "aaall" + "aaaaP");
    for (let x = 22; x < 38; x++) {
      for (let y = 10; y < 20; y++) {
        const onLine = x - y === 14 || x - y === 15;
        expect(onGrassBorder(stairs, x, y)).toBe(onLine);
      }
    }
  });

  it("darken border pixels by GRASS_BORDER_SHADE", () => {
    const border = parseMap(3, 1, "adP");
    const chunk = chunkPixels(border, 0, 0, painter);
    const before = [...chunk.pixels];
    drawGrassBorders(border, chunk, 0, 0);
    for (let y = 0; y < TILE_SIZE; y++) {
      for (let x = 0; x < 3 * TILE_SIZE; x++) {
        const i = (y * chunk.width + x) * 4;
        const f = onGrassBorder(border, x, y) ? GRASS_BORDER_SHADE : 1;
        for (let c = 0; c < 3; c++) expect(Math.abs(chunk.pixels[i + c] - before[i + c] * f)).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe("drawGrassTufts", () => {
  /** A square map: the left half one grass code, the right half another, player spawn bottom right. */
  function twoGrassMap(size: number, left: string, right: string) {
    const rows = Array.from({ length: size }, (_, y) =>
      Array.from({ length: size }, (_, x) => (x === size - 1 && y === size - 1 ? "P" : x < size / 2 ? left : right)).join(""),
    );
    return parseMap(size, size, rows.join(""));
  }

  /** The whole map as one chunk, with tufts. Returns a function giving the color at (x, y). */
  function render(map: ReturnType<typeof twoGrassMap>) {
    const chunk = chunkPixels(map, 0, 0, grassPainter(TERRAIN_DRAW_COLORS));
    drawGrassTufts(map, chunk, 0, 0);
    return (x: number, y: number) => [...chunk.pixels.slice((y * chunk.width + x) * 4, (y * chunk.width + x) * 4 + 3)];
  }

  it("draws the tufts of the cells in the light and dark shades", () => {
    const field = twoGrassMap(20, "a", "a");
    const at = render(field);
    const shades = [GRASS_STYLES.grass.light, GRASS_STYLES.grass.dark].map(hexToRgb);
    let tuftPixels = 0;
    for (let cy = 0; cy < 4; cy++) {
      for (let cx = 0; cx < 4; cx++) {
        for (const p of grassTuft(cx, cy, GRASS_STYLES.grass.tuftChance)?.pixels ?? []) {
          if (p.x < 0 || p.y < 0 || p.x >= 200 || p.y >= 200) continue;
          expect(shades).toContainEqual(at(p.x, p.y));
          tuftPixels++;
        }
      }
    }
    expect(tuftPixels).toBeGreaterThan(0);
  });

  it("never draws a tuft over another grass type", () => {
    const size = 40;
    const at = render(twoGrassMap(size, "a", "l"));
    const grassShades = [GRASS_STYLES.grass.light, GRASS_STYLES.grass.dark].map(hexToRgb);
    const lightShades = [GRASS_STYLES.lightGrass.light, GRASS_STYLES.lightGrass.dark].map(hexToRgb);
    const among = (shades: readonly Rgb[], color: number[]) => shades.some((s) => s.every((v, i) => v === color[i]));
    let found = 0;
    // Collected, as an expect for each of the 160,000 pixels takes seconds.
    const wrong: { x: number; y: number }[] = [];
    for (let y = 0; y < size * TILE_SIZE; y++) {
      for (let x = 0; x < size * TILE_SIZE; x++) {
        const left = x < (size / 2) * TILE_SIZE;
        const color = at(x, y);
        if (among(left ? lightShades : grassShades, color)) wrong.push({ x, y });
        if (among(left ? grassShades : lightShades, color)) found++;
      }
    }
    expect(wrong).toEqual([]);
    expect(found).toBeGreaterThan(0); // there are tufts at all
  });

  it("draws nothing outside the chunk", () => {
    const field = twoGrassMap(20, "a", "a");
    const chunk = chunkPixels(field, 0, 0, grassPainter(TERRAIN_DRAW_COLORS));
    const before = [...chunk.pixels];
    drawGrassTufts(field, chunk, 10_000, 10_000); // a chunk far away from these pixels
    expect([...chunk.pixels]).toEqual(before);
  });
});
