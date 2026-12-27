import { TILE_SIZE, terrainAt, type GameMap, type Terrain } from "@prymoris/shared";
import { painter } from "./fireTexture";
import { hash2 } from "./grassTexture";
import { drawShadow, valueNoise } from "./rockTexture";
import { blend, shade } from "./stamps";
import { hexToRgb, setPixel, type ChunkPixels, type Rgb, type TilePainter } from "./terrainChunks";
import { visualTerrainAt } from "./terrainShape";

/**
 * What people built of stone, and the land they plough: masonry (walls and towers, seen from above, that block), flagstones (floors)
 * and ploughed fields. Everything is derived from the position.
 */

/** The colors of the low-detail map. */
export const MASONRY_COLOR = "#8f8a80";
export const FLAGSTONE_COLOR = "#857f73";
export const FURROW_COLOR = "#6b4d33";

const noise = (x: number, y: number, size: number, seed: number) => valueNoise(x, y, size, seed).v;
const grain = (x: number, y: number, amount: number, seed: number) => 1 + (hash2(x, y, seed) - 0.5) * amount;

/** Which block of a wall or floor a point is in, and how far it is from the edges of that block: blocks lie in rows, shifted like bricks. */
function blockAt(x: number, y: number, long: number, high: number, seed: number) {
  const row = Math.floor(y / high);
  const shifted = x + hash2(row, 1, seed) * long;
  const column = Math.floor(shifted / long);
  // The joints between the blocks of a row are not all at the same distance.
  const joint = (n: number) => (n + (hash2(n, row, seed + 1) - 0.5) * 0.45) * long;
  const [left, right] = shifted < joint(column) ? [column - 1, column] : shifted >= joint(column + 1) ? [column + 1, column + 2] : [column, column + 1];
  return { id: hash2(left, row, seed + 2), left: shifted - joint(left), right: joint(right) - shifted, top: y - row * high, bottom: (row + 1) * high - y };
}

const SNOWY: ReadonlySet<Terrain | null> = new Set<Terrain | null>(["snow", "snowyGround", "snowyMountain", "snowyPineWood"]);
const BURNT: ReadonlySet<Terrain | null> = new Set<Terrain | null>(["hotFloor", "superHotFloor", "lava", "lavaCrust", "cinderField", "ashGround", "activeVolcano", "inactiveVolcano", "basaltColumns", "obsidianField", "sulfurGround", "charredWood"]);
const NEAR = 4;

/** What the land around a wall leaves on it: snow or soot (0 to 1 each). */
export function weathering(map: GameMap, tileX: number, tileY: number): { snow: number; soot: number } {
  let [snow, soot, open] = [0, 0, 0];
  for (let dy = -NEAR; dy <= NEAR; dy++) {
    for (let dx = -NEAR; dx <= NEAR; dx++) {
      const terrain = terrainAt(map, tileX + dx, tileY + dy);
      if (terrain === "masonry" || terrain === "flagstones" || terrain === null) continue;
      open++;
      if (SNOWY.has(terrain)) snow++;
      else if (BURNT.has(terrain)) soot++;
    }
  }
  return open === 0 ? { snow: 0, soot: 0 } : { snow: snow / open, soot: soot / open };
}

const [STONE_LOW, STONE_HIGH, MORTAR, SNOW, SOOT] = ["#7d776c", "#a39c8f", "#57524a", "#eef3f8", "#2c2624"].map(hexToRgb);
/** The top of a wall: rows of cut blocks with mortar between them. */
export const masonryPainter: TilePainter = (map, tileX, tileY, chunk, px0, py0) => {
  const { snow, soot } = weathering(map, tileX, tileY);
  for (let ly = 0; ly < TILE_SIZE; ly++) {
    for (let lx = 0; lx < TILE_SIZE; lx++) {
      const [x, y] = [tileX * TILE_SIZE + lx, tileY * TILE_SIZE + ly];
      const b = blockAt(x, y, 15, 10, 1701);
      const mortar = b.top < 1 || b.left < 1;
      let color = mortar ? MORTAR : shade(blend(STONE_LOW, STONE_HIGH, b.id), b.top < 2 || b.left < 2 ? 1.12 : b.bottom <= 1 || b.right <= 1 ? 0.85 : 1);
      color = shade(color, grain(x, y, 0.1, 1704) * (1 + noise(x, y, 40, 1705) * 0.16));
      if (soot > 0) color = blend(color, SOOT, Math.min(0.62, soot * 0.7 + noise(x, y, 24, 1706) * 0.25));
      if (snow > 0.15 && noise(x, y, 17, 1707) * 1.1 + hash2(x, y, 1708) * 0.12 < snow * 0.52 - 0.12) color = shade(SNOW, grain(x, y, 0.04, 1709));
      setPixel(chunk, px0 + lx, py0 + ly, ...color);
    }
  }
};

/** How wide the lit and the dark edge of a wall are, and how far its shadow falls (world units). */
const EDGE = 2;
const WALL_SHADOW = 9;
/** After the corners are cut: the edges of the walls catch the light on the upper left, and the walls throw a shadow. */
export function drawMasonry(map: GameMap, chunk: ChunkPixels, originX: number, originY: number): void {
  const { width, height, pixels } = chunk;
  for (let ty = Math.floor(originY / TILE_SIZE); ty * TILE_SIZE < originY + height; ty++) {
    for (let tx = Math.floor(originX / TILE_SIZE); tx * TILE_SIZE < originX + width; tx++) {
      let [near, inside] = [false, true];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) terrainAt(map, tx + dx, ty + dy) === "masonry" ? (near = true) : (inside = false);
      if (!near || inside) continue;
      for (let y = Math.max(ty * TILE_SIZE, originY); y < Math.min((ty + 1) * TILE_SIZE, originY + height); y++) {
        for (let x = Math.max(tx * TILE_SIZE, originX); x < Math.min((tx + 1) * TILE_SIZE, originX + width); x++) {
          if (visualTerrainAt(map, x, y) !== "masonry") continue;
          const lit = visualTerrainAt(map, x - EDGE, y) !== "masonry" || visualTerrainAt(map, x, y - EDGE) !== "masonry";
          const dark = visualTerrainAt(map, x + EDGE, y) !== "masonry" || visualTerrainAt(map, x, y + EDGE) !== "masonry";
          if (lit === dark) continue;
          const k = ((y - originY) * width + x - originX) * 4;
          for (let c = 0; c < 3; c++) pixels[k + c] = lit ? pixels[k + c] + (255 - pixels[k + c]) * 0.3 : pixels[k + c] * 0.55;
        }
      }
    }
  }
  drawShadow(map, chunk, originX, originY, "masonry", WALL_SHADOW, 0.6);
}

const [SLAB_LOW, SLAB_HIGH, JOINT, GREEN] = ["#7a7468", "#989184", "#4f4b42", "#5f6b3c"].map(hexToRgb);
/** Big worn slabs, with moss in some of the joints. */
export const flagstonePainter = () =>
  painter(() => (x, y): Rgb => {
    const b = blockAt(x, y, 22, 16, 1721);
    const edge = Math.min(b.left, b.top);
    if (edge < 1.2) return shade(blend(JOINT, GREEN, noise(x, y, 60, 1725) > 0.12 ? 0.6 : 0), grain(x, y, 0.2, 1726));
    const color = blend(SLAB_LOW, SLAB_HIGH, b.id * 0.75 + noise(x, y, 46, 1727) * 0.5 + 0.12);
    const bevel = edge < 2.4 ? 1.09 : b.bottom <= 1 || b.right <= 1 ? 0.88 : 1;
    const chipped = b.id > 0.7 && Math.abs(noise(x, y, 19, 1728)) < 0.018 ? 0.72 : 1;
    return shade(color, bevel * chipped * grain(x, y, 0.09, 1729));
  });

/** The rows of a ploughed field are this far apart. */
const FURROW = 10;
const [SOIL_LOW, SOIL_HIGH, SPROUT_LOW, SPROUT_HIGH] = ["#4d3623", "#86623f", "#4f7a2c", "#8fb44a"].map(hexToRgb);
/** Rows of loose soil with young plants on them. */
export const ploughedPainter = () =>
  painter(() => (x, y): Rgb => {
    const row = Math.floor(y / FURROW);
    const across = (y - row * FURROW) / FURROW;
    const soil = shade(blend(SOIL_LOW, SOIL_HIGH, across < 0.6 ? Math.sin((across / 0.6) * Math.PI) * (1.1 - across * 0.6) : 0), grain(x, y, 0.26, 1742));
    const plant = Math.floor(x / 7);
    const [px, py] = [(plant + 0.3 + hash2(plant, row, 1743) * 0.4) * 7, (row + 0.3) * FURROW];
    const far = Math.hypot(x - px, (y - py) * 1.1) - 1.6 - hash2(plant, row, 1744) * 1.5;
    if (hash2(plant, row, 1745) < 0.12 || far > 0) return soil;
    return shade(blend(SPROUT_LOW, SPROUT_HIGH, 0.5 - (x - px + y - py) * 0.16), grain(x, y, 0.2, 1746));
  });
