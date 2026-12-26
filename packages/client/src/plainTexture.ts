import { TILE_SIZE } from "@prymoris/shared";
import { hash2 } from "./grassTexture";
import { valueNoise } from "./rockTexture";
import { BLACK, Stamp, blend, shade } from "./stamps";
import { hexToRgb, setPixel, type Rgb, type TilePainter } from "./terrainChunks";

/**
 * The floors of the Great Plain: tall grass, dry steppe and flower meadows. All can be walked on. The plants on them are
 * drawn by drawFloorPlants (woodFloorTexture.ts). Everything is derived from the position.
 */

/** The colors of the low-detail map: roughly what the floors look like from far away. */
export const TALL_GRASS_COLOR = "#968f49";
export const STEPPE_COLOR = "#a3915a";
export const FLOWER_MEADOW_COLOR = "#66893f";

type Random = (n: number) => number;
const noise = (x: number, y: number, size: number, seed: number) => valueNoise(x, y, size, seed).v;
const grain = (x: number, y: number, amount: number, seed: number) => 1 + (hash2(x, y, seed) - 0.5) * amount;

const [STRAW_DARK, STRAW_LIGHT] = ["#6c6c33", "#8b8142"].map(hexToRgb);
/** The ground below the tall grass. */
export const strawColor = (x: number, y: number): Rgb => shade(blend(STRAW_DARK, STRAW_LIGHT, 0.5 + noise(x, y, 40, 1201)), grain(x, y, 0.14, 1202));

const [MEADOW_DARK, MEADOW_LIGHT] = ["#4d7a37", "#63873f"].map(hexToRgb);
/** The grass below the flowers. */
export const meadowColor = (x: number, y: number): Rgb => shade(blend(MEADOW_DARK, MEADOW_LIGHT, 0.5 + noise(x, y, 28, 1211)), grain(x, y, 0.16, 1212));

const [EARTH_DARK, EARTH_LIGHT, DRY_GRASS] = ["#a08a56", "#b59d66", "#96904c"].map(hexToRgb);
/** The size of a slab of dry earth (world units). */
const SLAB = 20;
/** Above 0 dry grass covers the earth. */
const dryGrassAt = (x: number, y: number) => noise(x, y, 50, 1221) + noise(x, y, 13, 1222) * 0.5 - 0.02;

/** Dry earth that is cracked into slabs, with dry grass over a part of it. */
export function steppePainter(): TilePainter {
  return (_map, tileX, tileY, chunk, px0, py0) => {
    // The middles of the slabs that can reach this tile.
    const [left, top] = [tileX * TILE_SIZE, tileY * TILE_SIZE];
    const slabs: { x: number; y: number; tint: number }[] = [];
    for (let cy = Math.floor((top - 3) / SLAB) - 1; cy <= Math.floor((top + TILE_SIZE + 3) / SLAB) + 1; cy++) {
      for (let cx = Math.floor((left - 3) / SLAB) - 1; cx <= Math.floor((left + TILE_SIZE + 3) / SLAB) + 1; cx++) {
        slabs.push({ x: (cx + 0.1 + hash2(cx, cy, 1223) * 0.8) * SLAB, y: (cy + 0.1 + hash2(cx, cy, 1224) * 0.8) * SLAB, tint: hash2(cx, cy, 1225) - 0.5 });
      }
    }
    for (let ly = 0; ly < TILE_SIZE; ly++) {
      for (let lx = 0; lx < TILE_SIZE; lx++) {
        const [x, y] = [left + lx, top + ly];
        const cover = dryGrassAt(x, y) * 6;
        let color = DRY_GRASS;
        if (cover < 1) {
          const [u, v] = [x + noise(x, y, 9, 1226) * 5, y + noise(x, y, 9, 1227) * 5];
          let [nearest, next] = [Infinity, Infinity];
          let [a, b] = [slabs[0], slabs[0]];
          for (const slab of slabs) {
            const d = (u - slab.x) ** 2 + (v - slab.y) ** 2;
            if (d < nearest) [next, b, nearest, a] = [nearest, a, d, slab];
            else if (d < next) [next, b] = [d, slab];
          }
          /** How far the crack between the two nearest slabs is. */
          const gap = (next - nearest) / (2 * Math.hypot(a.x - b.x, a.y - b.y));
          const earth = blend(EARTH_DARK, EARTH_LIGHT, 0.5 + noise(x, y, 30, 1228) + a.tint * 0.25);
          color = blend(gap < 1.1 ? shade(earth, 0.68) : earth, DRY_GRASS, cover);
        }
        setPixel(chunk, px0 + lx, py0 + ly, ...shade(color, grain(x, y, 0.12, 1229)));
      }
    }
  };
}

/** A blade of grass from (x, y), that bends over to one side. */
function blade(s: Stamp, x: number, y: number, length: number, lean: number, width: number, color: Rgb): void {
  s.line([x, y, x + lean * 0.35, y - length * 0.6], width, width * 0.8, shade(color, 0.8));
  s.line([x + lean * 0.35, y - length * 0.6, x + lean, y - length], width * 0.8, 0.4, color);
}

const [TALL_DARK, TALL_LIGHT] = ["#8a8c43", "#c0ad62"].map(hexToRgb);
/** The wind goes over the tall grass in waves: 0 to 1, how light it is and how far it bends. */
export const windAt = (x: number, y: number) => Math.max(0, Math.min(1, 0.5 + noise(x, y, 70, 1231)));
/** A tuft of tall grass in this much wind. */
export function tallGrass(r: Random, wind: number): Stamp {
  const s = new Stamp(22);
  const color = blend(TALL_DARK, TALL_LIGHT, 0.45 + (wind - 0.5) * 1.1 + (r(1) - 0.5) * 0.35);
  for (let k = 0; k < 4; k++) {
    blade(s, r(2 + k) * 7 - 3.5, r(7 + k) * 4, 8 + r(12 + k) * 6, 4 + (wind - 0.5) * 7 + r(17 + k) * 4, 1.5, shade(color, 0.82 + r(22 + k) * 0.35));
  }
  return s;
}

const [TUFT_DARK, TUFT_LIGHT] = ["#a2934e", "#cdbb78"].map(hexToRgb);
export const steppeTuftGrows = (x: number, y: number) => noise(x, y, 50, 1221) > -0.12 || hash2(x, y, 1241) < 0.25;
export function steppeTuft(r: Random): Stamp {
  const s = new Stamp(16);
  for (let k = 0; k < 7; k++) blade(s, (k - 3) * 0.7, 0, 5 + r(1 + k) * 6, (k - 3) * 1.8, 1.1, blend(TUFT_DARK, TUFT_LIGHT, r(9 + k)));
  return s;
}

const MEADOW_BLADE = hexToRgb("#6f9446");
export function meadowTuft(r: Random): Stamp {
  const s = new Stamp(14);
  for (let k = 0; k < 3; k++) blade(s, k * 2 - 2, 0, 5 + r(k) * 4, (k - 1) * 2.5, 1.1, shade(MEADOW_BLADE, 0.85 + r(5 + k) * 0.3));
  return s;
}

/** Poppies, buttercups, daisies and lavender: every kind has its own part of a meadow. */
const FLOWERS = ["#b6584a", "#d8c36a", "#dcd8cc", "#7f79ad"].map(hexToRgb);
const [POPPY_HEART, HEART] = ["#33241f", "#8a6a2c"].map(hexToRgb);
const bloomAt = (x: number, y: number) => noise(x, y, 66, 1251) + noise(x, y, 17, 1252) * 0.4;
/** Which flower grows here: 0 to 1, a quarter for every kind. */
export const flowerKindAt = (x: number, y: number) => {
  const bloom = bloomAt(x, y);
  return (bloom > 0.22 ? 0 : bloom > 0 ? 1 : bloom > -0.22 ? 2 : 3) / FLOWERS.length;
};
/** Between two kinds of flowers there are few. */
export const flowerGrows = (x: number, y: number) => Math.abs(bloomAt(x, y)) >= 0.05 || hash2(x, y, 1253) < 0.2;
export function flower(r: Random, kindAt: number): Stamp {
  const s = new Stamp(5);
  const kind = Math.floor(kindAt * FLOWERS.length + 0.001);
  const radius = 1.5 + r(1) * 0.9;
  s.disc(0.8, 1, radius, BLACK, 0.2);
  s.disc(0, 0, radius, shade(FLOWERS[kind], 0.88 + r(2) * 0.2));
  s.disc(0, 0, 0.5, kind === 0 ? POPPY_HEART : HEART);
  return s;
}
