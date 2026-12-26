import { TILE_SIZE, terrainAt, type GameMap, type Terrain } from "@prymoris/shared";
import { STEAM_REACH, VENT_CELL, cinderBits, glassShards, lavaBomb, steam } from "./fireTexture";
import { tundraBerry, tundraIsBare, tundraStone } from "./frostTexture";
import { hash2 } from "./grassTexture";
import { meadowStone, mountainFlowers, mountainFlowersGrow } from "./mountainTexture";
import { flower, flowerGrows, flowerKindAt, meadowColor, meadowTuft, steppeTuft, steppeTuftGrows, strawColor, tallGrass, windAt } from "./plainTexture";
import { valueNoise } from "./rockTexture";
import { BLACK, Stamp, blend, shade } from "./stamps";
import { hexToRgb, setPixel, type ChunkPixels, type Rgb, type TilePainter } from "./terrainChunks";
import { visualTerrainAt } from "./terrainShape";

/**
 * The floors of the woods of Eldergrove (moss, a field of ferns and ash) and of the Delta Marsh (reeds and duckweed). It also draws the plants of
 * the Great Plain (plainTexture.ts) and what lies on the floors of the Fire Lands and the Lava Lands (fireTexture.ts) and on the tundra (frostTexture.ts), and on the meadows of Stonecrown (mountainTexture.ts). All can be walked on, so they stay flat: the
 * plants have a faint shadow only. Everything is derived from the position.
 */

/** The colors of the low-detail map: roughly what the floors look like from far away. */
export const MOSS_COLOR = "#566a34";
export const FERN_COLOR = "#3f5f30";
export const ASH_COLOR = "#6b6662";
export const REED_COLOR = "#74803f";
export const DUCKWEED_COLOR = "#6c8a45";

/** Light from the upper left on soft hills of about this size: about -1 to 1. */
function light(x: number, y: number, size: number, seed: number): number {
  const { dx, dy } = valueNoise(x, y, size, seed);
  return -(dx + dy) * size * 0.5;
}

const [MOSS_DARK, MOSS_LIGHT, EARTH] = ["#34552c", "#6d7f3a", "#3f3524"].map(hexToRgb);
/** Soft cushions of moss, with bare earth here and there. */
export function mossColor(x: number, y: number): Rgb {
  const patch = valueNoise(x, y, 38, 1101).v * 0.6 + valueNoise(x, y, 13, 1102).v * 0.45;
  const bare = valueNoise(x, y, 27, 1103).v + valueNoise(x, y, 9, 1104).v * 0.4;
  const color = blend(blend(MOSS_DARK, MOSS_LIGHT, 0.42 + patch * 0.6), EARTH, (bare - 0.62) * 8);
  return shade(color, 1 + light(x, y, 11, 1105) * 0.13 + light(x, y, 24, 1106) * 0.1 + (hash2(x, y, 1107) - 0.5) * 0.16);
}

const [ASH_DARK, ASH_LIGHT, BURNT] = ["#57534f", "#8a8580", "#332d29"].map(hexToRgb);
/** Grey ash in soft drifts, with burnt earth showing through. */
export function ashColor(x: number, y: number): Rgb {
  const patch = valueNoise(x, y, 46, 1111).v * 0.7 + valueNoise(x, y, 14, 1112).v * 0.35;
  const bare = valueNoise(x, y, 31, 1113).v + valueNoise(x, y, 8, 1114).v * 0.35;
  const color = blend(blend(ASH_DARK, ASH_LIGHT, 0.45 + patch * 0.6), BURNT, Math.min(0.85, (bare - 0.45) * 4));
  return shade(color, 1 + light(x, y, 19, 1115) * 0.08 + (hash2(x, y, 1116) - 0.5) * 0.12);
}

const [FERN_DARK, FERN_LIGHT] = ["#26401f", "#35502a"].map(hexToRgb);
/** The dark ground below the ferns. */
const fernGround = (x: number, y: number): Rgb => shade(blend(FERN_DARK, FERN_LIGHT, 0.5 + valueNoise(x, y, 16, 1121).v), 1 + (hash2(x, y, 1122) - 0.5) * 0.14);

const [WET_DARK, WET_LIGHT] = ["#26382f", "#3c4630"].map(hexToRgb);
/** The wet ground between the reeds. */
const reedGround = (x: number, y: number): Rgb => shade(blend(WET_DARK, WET_LIGHT, 0.5 + valueNoise(x, y, 22, 1151).v), 1 + (hash2(x, y, 1152) - 0.5) * 0.1);

/** Above 0 duckweed covers the water. */
const duckweedAt = (x: number, y: number) => valueNoise(x, y, 46, 1161).v + valueNoise(x, y, 15, 1162).v * 0.6 + valueNoise(x, y, 5, 1163).v * 0.25 + 0.22;
const [POOL_DARK, POOL_LIGHT, WEED_DARK, WEED_LIGHT] = ["#2b5a55", "#3d766a", "#6b8538", "#8a9c48"].map(hexToRgb);
/** Dark, still water with a green cover of duckweed over most of it. */
function duckweedColor(x: number, y: number): Rgb {
  const weed = duckweedAt(x, y);
  if (weed <= 0) return shade(blend(POOL_DARK, POOL_LIGHT, 0.5 + valueNoise(x, y, 24, 1164).v), 0.975 + hash2(x, y, 1165) * 0.05);
  const speckle = 0.83 + hash2(Math.floor(x / 2), Math.floor(y / 2), 1166) * 0.34;
  return shade(blend(WEED_DARK, WEED_LIGHT, 0.5 + valueNoise(x, y, 12, 1167).v), speckle * (weed < 0.05 ? 0.85 : 1));
}

const painter = (colorAt: (x: number, y: number) => Rgb): TilePainter => (_map, tileX, tileY, chunk, px0, py0) => {
  for (let ly = 0; ly < TILE_SIZE; ly++) {
    for (let lx = 0; lx < TILE_SIZE; lx++) setPixel(chunk, px0 + lx, py0 + ly, ...colorAt(tileX * TILE_SIZE + lx, tileY * TILE_SIZE + ly));
  }
};
export const mossPainter = () => painter(mossColor);
export const ashPainter = () => painter(ashColor);
export const fernPainter = () => painter(fernGround);
export const reedPainter = () => painter(reedGround);
export const duckweedPainter = () => painter(duckweedColor);
export const tallGrassPainter = () => painter(strawColor);
export const meadowPainter = () => painter(meadowColor);

type Random = (n: number) => number;

const FERN_COLORS = ["#3c6130", "#4a6d38", "#587840"].map(hexToRgb);
/** A fern from above: six to eight fronds with leaflets on both sides. */
function fern(r: Random): Stamp {
  const s = new Stamp(20);
  const radius = 9 + r(1) * 5;
  const color = FERN_COLORS[Math.floor(r(2) * FERN_COLORS.length)];
  const count = 6 + Math.floor(r(3) * 3);
  for (const shadow of [true, false]) {
    const off = shadow ? 2 : 0;
    for (let k = 0; k < count; k++) {
      const angle = r(4) * 2 * Math.PI + (k * 2 * Math.PI) / count + (r(10 + k) - 0.5) * 0.35;
      const length = radius * (0.82 + r(20 + k) * 0.3);
      const bend = (r(30 + k) - 0.5) * 0.7;
      const lit = -(Math.cos(angle) + Math.sin(angle)) / Math.SQRT2;
      for (let d = 1.5; d < length; d += 1.6) {
        const t = d / length;
        const along = angle + bend * t * t;
        const [x, y] = [off + Math.cos(along) * d, off + Math.sin(along) * d];
        const wide = radius * 0.34 * (1 - t) ** 0.75 * Math.min(1, t * 5);
        for (const side of [-1, 1]) {
          const leaf = along + side * 1.05;
          s.line([x, y, x + Math.cos(leaf) * wide, y + Math.sin(leaf) * wide], 1.1, 0.5, shadow ? BLACK : shade(color, 1 + (lit + side * 0.25) * 0.22), shadow ? 0.12 : 1);
        }
      }
      if (!shadow) s.line([0, 0, Math.cos(angle + bend * 0.4) * length * 0.75, Math.sin(angle + bend * 0.4) * length * 0.75], 0.9, 0.3, shade(color, 1.3), 0.8);
    }
  }
  return s;
}

const COAL = hexToRgb("#26211f");
const SHOOT = hexToRgb("#7a9a48");
/** What lies in the ash: a burnt branch, a young shoot or some crumbs of coal. */
function ashLitter(r: Random): Stamp {
  const s = new Stamp(20);
  const kind = r(1);
  if (kind < 0.35) {
    const angle = r(2) * 2 * Math.PI;
    const length = 7 + r(3) * 9;
    const [x, y] = [Math.cos(angle) * length, Math.sin(angle) * length];
    s.line([1, 2, x + 1, y + 2], 2.5, 1, BLACK, 0.25);
    s.line([0, 0, x, y], 2.6, 1, COAL);
    s.line([x * 0.5, y * 0.5, x * 0.6 + Math.cos(angle + 1) * 5, y * 0.6 + Math.sin(angle + 1) * 5], 1.5, 0.7, COAL);
  } else if (kind < 0.6) {
    for (let k = 0; k < 5; k++) {
      const angle = -Math.PI / 2 + (k - 2) * 0.5;
      const length = 4 + r(4 + k) * 3;
      s.line([0, 0, Math.cos(angle) * length, Math.sin(angle) * length], 1.6, 0.6, shade(SHOOT, 0.8 + r(10 + k) * 0.3));
    }
  } else for (let k = 0; k < 4; k++) s.disc(r(5 + k) * 12 - 6, r(9 + k) * 12 - 6, 0.6 + r(13 + k), COAL);
  return s;
}

const [REED_DARK, REED_LIGHT, REED_STEM, CATTAIL] = ["#5d7340", "#8f9554", "#7c7440", "#5b3a22"].map(hexToRgb);
/** A tuft of reeds, sometimes with a cattail. */
function reeds(r: Random): Stamp {
  const s = new Stamp(24);
  const color = blend(REED_DARK, REED_LIGHT, r(1));
  for (let k = 0; k < 8; k++) {
    const [x, y, length, lean] = [r(2 + k) * 12 - 6, r(12 + k) * 8 - 4, 11 + r(22 + k) * 8, (r(32 + k) - 0.4) * 8];
    const leaf = shade(color, 0.8 + r(42 + k) * 0.35);
    s.line([x, y, x + lean * 0.35, y - length * 0.6], 1.6, 1.3, shade(leaf, 0.8));
    s.line([x + lean * 0.35, y - length * 0.6, x + lean, y - length], 1.3, 0.4, leaf);
  }
  if (r(60) < 0.16) {
    s.line([0, 0, 1, -21], 1, 1, REED_STEM);
    s.line([1, -15, 1.3, -21], 3.2, 3.2, CATTAIL);
  }
  return s;
}

const [LILY, LILY_FLOWER, LILY_HEART] = ["#5f8f4a", "#ddd3d6", "#d3b354"].map(hexToRgb);
/** A few lily pads with a notch in them, sometimes with a flower. */
function lilies(r: Random): Stamp {
  const s = new Stamp(22);
  for (let k = 0; k < 3; k++) {
    const angle = r(1 + k) * 2 * Math.PI;
    const [x, y, radius, notch] = [Math.cos(angle) * 5.4 * k, Math.sin(angle) * 5.4 * k, 4 + r(5 + k) * 2.5, (r(9 + k) - 0.5) * 2 * Math.PI];
    s.disc(x + 1, y + 1.5, radius, BLACK, 0.2);
    s.shape(x, y, radius, (a) => (Math.cos(a - notch) > 0.955 ? 0 : radius), (dx, dy) => shade(LILY, 1 - (dx + dy) * 0.02));
  }
  if (r(20) < 0.35) {
    s.disc(0, 0, 2.6, LILY_FLOWER);
    s.disc(0, 0, 1, LILY_HEART);
  }
  return s;
}

interface Plant {
  terrain: Terrain;
  /** At most one in every square of this size (world units), with this chance. */
  cell: number;
  chance: number;
  /** Draws one of its looks. `kind` is what kindAt gave, in steps of KINDS_PER_PLANT (0 without kindAt). */
  make: (r: Random, kind: number) => Stamp;
  /** What the place does to it, from 0 to 1: the wind, or which flower it is. */
  kindAt?: (x: number, y: number) => number;
  /** Where on its floor it grows; everywhere when left out. */
  grows?: (x: number, y: number) => boolean;
  /** How far its looks reach from its middle, when that is more than REACH. */
  reach?: number;
}
const LOOKS = 24;
const KINDS_PER_PLANT = 8;
export const FLOOR_PLANTS = {
  fern: { terrain: "fernField", cell: 12, chance: 0.95, make: fern },
  ashLitter: { terrain: "ashGround", cell: 28, chance: 0.75, make: ashLitter },
  reeds: { terrain: "reedBed", cell: 9, chance: 0.97, make: reeds },
  lilies: { terrain: "duckweed", cell: 22, chance: 0.6, make: lilies, grows: (x, y) => duckweedAt(x, y) < -0.08 },
  tallGrass: { terrain: "tallGrass", cell: 7, chance: 1, make: tallGrass, kindAt: windAt },
  steppeTuft: { terrain: "drySteppe", cell: 13, chance: 0.6, make: steppeTuft, grows: steppeTuftGrows },
  meadowTuft: { terrain: "flowerMeadow", cell: 9, chance: 0.8, make: meadowTuft },
  flower: { terrain: "flowerMeadow", cell: 6, chance: 0.5, make: flower, kindAt: flowerKindAt, grows: flowerGrows },
  cinderBits: { terrain: "cinderField", cell: 9, chance: 0.5, make: cinderBits },
  lavaBomb: { terrain: "cinderField", cell: 46, chance: 0.6, make: lavaBomb },
  glassShards: { terrain: "obsidianField", cell: 40, chance: 0.55, make: glassShards },
  tundraBerry: { terrain: "tundra", cell: 12, chance: 0.35, make: tundraBerry, grows: tundraIsBare },
  tundraStone: { terrain: "tundra", cell: 26, chance: 0.5, make: tundraStone, grows: tundraIsBare },
  meadowStone: { terrain: "mountainMeadow", cell: 30, chance: 0.55, make: meadowStone },
  mountainFlowers: { terrain: "mountainMeadow", cell: 24, chance: 0.6, make: mountainFlowers, grows: mountainFlowersGrow },
  steam: { terrain: "sulfurGround", cell: VENT_CELL, chance: 0.7, make: steam, reach: STEAM_REACH },
} as const satisfies Record<string, Plant>;
export type FloorPlant = keyof typeof FLOOR_PLANTS;

/** The plant of a square, or null: it stands on its own floor. */
export function floorPlantAt(map: GameMap, plant: FloorPlant, cellX: number, cellY: number): { x: number; y: number; look: number; kind: number } | null {
  const { terrain, cell, chance, grows, kindAt }: Plant = FLOOR_PLANTS[plant];
  const r = (n: number) => hash2(cellX, cellY, 1130 + n);
  if (r(0) >= chance) return null;
  const x = cellX * cell + Math.floor(r(1) * cell);
  const y = cellY * cell + Math.floor(r(2) * cell);
  if (terrainAt(map, Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE)) !== terrain || visualTerrainAt(map, x, y) !== terrain) return null;
  if (grows && !grows(x, y)) return null;
  const kind = kindAt ? Math.min(KINDS_PER_PLANT - 1, Math.floor(kindAt(x, y) * KINDS_PER_PLANT)) : 0;
  return { x, y, look: Math.floor(r(3) * LOOKS), kind };
}

const stamps = new Map<string, Stamp>();
const REACH = 24;
const MOST_REACH = Math.max(REACH, STEAM_REACH);

/** Draws all plants of the floors, and what lies in the ash, on a chunk whose top-left corner is at world (originX, originY). They hang a little over the edge of their floor. */
export function drawFloorPlants(map: GameMap, chunk: ChunkPixels, originX: number, originY: number): void {
  const found = new Set<Terrain | null>();
  const tile = (v: number) => Math.floor(v / TILE_SIZE);
  for (let ty = tile(originY - MOST_REACH); ty <= tile(originY + chunk.height + MOST_REACH); ty++) for (let tx = tile(originX - MOST_REACH); tx <= tile(originX + chunk.width + MOST_REACH); tx++) found.add(terrainAt(map, tx, ty));
  for (const plant of Object.keys(FLOOR_PLANTS) as FloorPlant[]) {
    const { cell, make, terrain, reach = REACH }: Plant = FLOOR_PLANTS[plant];
    if (!found.has(terrain)) continue;
    for (let cy = Math.floor((originY - reach) / cell); cy * cell < originY + chunk.height + reach; cy++) {
      for (let cx = Math.floor((originX - reach) / cell); cx * cell < originX + chunk.width + reach; cx++) {
        const at = floorPlantAt(map, plant, cx, cy);
        if (!at) continue;
        const name = `${plant},${at.look},${at.kind}`;
        let stamp = stamps.get(name);
        if (!stamp) stamps.set(name, (stamp = make((n) => hash2(n, at.look, 1140), at.kind / KINDS_PER_PLANT)));
        stamp.drawOn(chunk, originX, originY, at.x, at.y);
      }
    }
  }
}
