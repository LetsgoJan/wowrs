import { TILE_SIZE, type GameMap } from "@prymoris/shared";
import { hash2 } from "./grassTexture";
import { hexToRgb, setPixel, type Rgb, type TilePainter } from "./terrainChunks";
import type { TileGroup } from "./townTexture";

/**
 * The roofs of the houses, seen from above. Every house (a group of connected house tiles) gets
 * its own roof design, chosen from the position of the house so it is the same for everyone:
 * a shape (hip or gable), a material and details (chimneys, dormers, skylights, a round turret,
 * moss). Every door gets a small entrance roof in the material of its house, sticking out of the
 * roof over the door, with the wooden door and a stone step at its front.
 *
 * A pitched roof is a height field over the house: the height of a point is how far it lies from
 * the eaves. Its faces, ridges, hips and valleys follow from that, for any shape of house:
 * - hip roof: the distance to the nearest edge of the house (in squares, the L∞ distance), so
 *   every edge slopes up, with hips at the outer corners and valleys at the inner corners;
 * - gable roof: per rectangular part, the distance to its two long sides only, so parts cross.
 * Both are the highest value over the maximal rectangles of the house.
 */

export type RoofShape = "hip" | "gable";
export type RoofMaterial = "clay" | "slate" | "shingles" | "thatch";
/** The direction a roof face slopes down to (its eaves side). */
export type Facing = "n" | "e" | "s" | "w";

/** A rectangle in world pixels; x1 and y1 exclusive. */
export interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface RoofPart extends Rect {
  /** Direction of the ridge of a gable roof: along the long side. */
  axis: "x" | "y";
}

export interface Chimney extends Rect {
  color: Rgb;
}

export interface Dormer extends Rect {
  facing: Facing;
}

/**
 * The entrance over a door: a small gable roof (like a dormer) over the door tiles and reaching
 * into the roof of the house, and in front of it the door itself (a strip along the door tiles).
 */
export interface Entrance extends Dormer {
  door: Rect;
}

/** A door of a house: its tiles (world pixels) and the side of the house it faces. */
export interface DoorSpot {
  tiles: Rect;
  facing: Facing;
}

export interface Turret {
  cx: number;
  cy: number;
  r: number;
}

export interface HouseRoof {
  /** Bounding box in tiles (inclusive). */
  box: TileGroup;
  shape: RoofShape;
  material: RoofMaterial;
  color: Rgb;
  parts: RoofPart[];
  chimneys: Chimney[];
  dormers: Dormer[];
  entrances: Entrance[];
  skylights: Rect[];
  turret: Turret | null;
  moss: boolean;
  /** Seed for the per-house noise of the texture. */
  seed: number;
  /** Is world pixel (x, y) on this house? */
  contains(x: number, y: number): boolean;
}

const T = TILE_SIZE;

interface MaterialStyle {
  colors: string[];
  /** Height (pixels) of a row of shingles, up the slope. */
  rowHeight: number;
  /** Width (pixels) of one shingle along the row; 0 for thatch (no shingles, straws). */
  shingleWidth: number;
  /** Shade of the joints between shingles and rows. */
  joint: number;
  /** How much single shingles differ in brightness. */
  tone: number;
  /** Shade of the ridge and hip caps. */
  ridge: number;
  /** Half the width (pixels) of the ridge and hip caps. */
  ridgeWidth: number;
}

export const MATERIALS: Record<RoofMaterial, MaterialStyle> = {
  clay: { colors: ["#a0522d", "#b25a32", "#8e4a2b"], rowHeight: 5, shingleWidth: 8, joint: 0.68, tone: 0.07, ridge: 0.6, ridgeWidth: 2 },
  slate: { colors: ["#5b6470", "#4f5866", "#6a6e78"], rowHeight: 4, shingleWidth: 6, joint: 0.7, tone: 0.12, ridge: 0.62, ridgeWidth: 2 },
  shingles: { colors: ["#8b6a43", "#7a5c3a", "#957650"], rowHeight: 4, shingleWidth: 5, joint: 0.62, tone: 0.16, ridge: 0.68, ridgeWidth: 2 },
  thatch: { colors: ["#c4a35a", "#b8954c", "#cdb06a"], rowHeight: 8, shingleWidth: 0, joint: 0.82, tone: 0.12, ridge: 0.72, ridgeWidth: 3 },
};
export const DOOR_COLOR = "#7b4a22";
export const DOOR_STEP_COLOR = "#9a948a";
const DOOR_FRAME_COLOR = hexToRgb("#3b1f0a");
const DOOR_KNOB_COLOR = hexToRgb("#e0b84a");
const MOSS_COLOR = hexToRgb("#5f7a3a");
const FLUE_COLOR = hexToRgb("#1a1310");
const GLASS_COLOR = hexToRgb("#2f4a63");
const GLASS_SHINE = hexToRgb("#7795b2");
const FRAME_COLOR = hexToRgb("#d8d2c4");
const FINIAL_COLOR = hexToRgb("#d9b44a");
const BRICK_COLORS = ["#8e3b2b", "#7d4a3a", "#8a8478"];

/** Brightness of a roof face by the side it slopes down to: the light comes from the upper left. */
export const FACING_LIGHT: Record<Facing, number> = { w: 1.08, n: 1.0, e: 0.84, s: 0.74 };
/** Brightness of the eaves line along the outside of the house. */
const EAVE_SHADE = 0.5;
/** Brightness of a shadow cast on the roof by a chimney, dormer or turret. */
const SHADOW_SHADE = 0.66;
/** Shadows fall this far (pixels) to the lower right. */
const SHADOW_OFFSET = 3;
/** Depth (pixels) of the strip at the front of a door tile that shows the door and its step. */
export const DOOR_STRIP = 5;
/** How far (pixels) an entrance roof reaches into the roof of its house. */
export const ENTRANCE_REACH = 18;

function shade([r, g, b]: Rgb, f: number): Rgb {
  return [Math.min(255, r * f), Math.min(255, g * f), Math.min(255, b * f)];
}

function mix(a: Rgb, b: Rgb, t: number): Rgb {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

/**
 * All maximal rectangles (inclusive tile boxes) of a set of tiles inside a box: rectangles of
 * tiles of the set that cannot grow in any direction. Together they cover the set; they overlap.
 */
export function maximalRectangles(inSet: (tx: number, ty: number) => boolean, box: TileGroup): TileGroup[] {
  const width = box.x1 - box.x0 + 1;
  const found: TileGroup[] = [];
  const rowFull = (y: number, xa: number, xb: number) => {
    if (y < box.y0 || y > box.y1) return false;
    for (let x = xa; x <= xb; x++) if (!inSet(x, y)) return false;
    return true;
  };
  for (let y0 = box.y0; y0 <= box.y1; y0++) {
    const cols = Array.from({ length: width }, (_, i) => inSet(box.x0 + i, y0));
    for (let y1 = y0; y1 <= box.y1; y1++) {
      if (y1 > y0) for (let i = 0; i < width; i++) cols[i] = cols[i] && inSet(box.x0 + i, y1);
      if (!cols.some(Boolean)) break;
      let i = 0;
      while (i < width) {
        if (!cols[i]) {
          i++;
          continue;
        }
        let end = i;
        while (end + 1 < width && cols[end + 1]) end++;
        // A run of columns is as wide as it can be; keep it if it cannot grow up or down either.
        const x0 = box.x0 + i;
        const x1 = box.x0 + end;
        if (!rowFull(y0 - 1, x0, x1) && !rowFull(y1 + 1, x0, x1)) found.push({ x0, y0, x1, y1 });
        i = end + 1;
      }
    }
  }
  return found;
}

export interface RoofPoint {
  /** Height above the eaves (pixels; with a slope of 1). */
  h: number;
  facing: Facing;
}

/** Height and facing of the roof at world point (x, y), or null when it is not on the roof. */
export function roofHeightAt(shape: RoofShape, parts: readonly RoofPart[], x: number, y: number): RoofPoint | null {
  let best: RoofPoint | null = null;
  for (const p of parts) {
    const dl = x - p.x0;
    const dr = p.x1 - x;
    const dt = y - p.y0;
    const db = p.y1 - y;
    if (dl < 0 || dr < 0 || dt < 0 || db < 0) continue;
    let h: number;
    let facing: Facing;
    if (shape === "gable") {
      if (p.axis === "x") [h, facing] = dt <= db ? [dt, "n"] : [db, "s"];
      else [h, facing] = dl <= dr ? [dl, "w"] : [dr, "e"];
    } else {
      [h, facing] = [dl, "w"];
      if (dt < h) [h, facing] = [dt, "n"];
      if (dr < h) [h, facing] = [dr, "e"];
      if (db < h) [h, facing] = [db, "s"];
    }
    if (!best || h > best.h) best = { h, facing };
  }
  return best;
}

const DIRECTION: Record<Facing, [number, number]> = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] };

/** Roof point at the center of world pixel (x, y). */
function pointAt(roof: HouseRoof, x: number, y: number): RoofPoint | null {
  return roof.contains(x, y) ? roofHeightAt(roof.shape, roof.parts, x + 0.5, y + 0.5) : null;
}

/** Is the pixel inside a rectangle? */
function inRect(r: Rect, x: number, y: number): boolean {
  return x >= r.x0 && x < r.x1 && y >= r.y0 && y < r.y1;
}

/** Smooth noise in [0, 1) with features of about `cell` pixels. */
function valueNoise(x: number, y: number, cell: number, seed: number): number {
  const fx = x / cell;
  const fy = y / cell;
  const ix = Math.floor(fx);
  const iy = Math.floor(fy);
  const sx = fx - ix;
  const sy = fy - iy;
  const u = sx * sx * (3 - 2 * sx);
  const v = sy * sy * (3 - 2 * sy);
  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Brightness of the shingle texture on a slope, from the height and the facing. */
function shingleShade(style: MaterialStyle, x: number, y: number, h: number, facing: Facing, seed: number): number {
  const row = Math.floor(h / style.rowHeight);
  const inRow = h - row * style.rowHeight;
  const along = facing === "n" || facing === "s" ? x : y;
  if (style.shingleWidth === 0) {
    // Thatch: straws running down the slope, in thick layers.
    const straw = Math.floor((along + row * 3) / 2);
    const k = 1 + (hash2(straw, row, seed) - 0.5) * 2 * style.tone;
    return inRow < 1.5 ? k * style.joint : k * (0.94 + 0.08 * (inRow / style.rowHeight));
  }
  const a = along + (row % 2) * (style.shingleWidth / 2);
  const index = Math.floor(a / style.shingleWidth);
  const inShingle = a - index * style.shingleWidth;
  if (inRow < 1 || inShingle < 1) return style.joint;
  return (1 + (hash2(index, row, seed) - 0.5) * 2 * style.tone) * (0.93 + 0.1 * (inRow / style.rowHeight));
}

/** Color of a pitched roof at world pixel (x, y), without details. */
function pitchedColor(roof: HouseRoof, x: number, y: number, p: RoofPoint): Rgb {
  const style = MATERIALS[roof.material];
  // A ridge, hip or valley where the facing changes: a ridge if both faces slope away from it.
  const w = style.ridgeWidth;
  for (const [dx, dy] of [[w, 0], [-w, 0], [0, w], [0, -w]] as const) {
    const q = pointAt(roof, x + dx, y + dy);
    if (!q || q.facing === p.facing) continue;
    const [ax, ay] = DIRECTION[p.facing];
    const [bx, by] = DIRECTION[q.facing];
    const ridge = ax * dx + ay * dy <= 0 && bx * dx + by * dy >= 0;
    return shade(roof.color, ridge ? style.ridge * FACING_LIGHT[p.facing] * 1.15 : style.ridge * 0.8);
  }
  return shade(roof.color, FACING_LIGHT[p.facing] * shingleShade(style, x, y, p.h, p.facing, roof.seed));
}

function chimneyColor(c: Chimney, x: number, y: number): Rgb {
  const lx = x - c.x0;
  const ly = y - c.y0;
  const size = c.x1 - c.x0;
  if (lx === 0 || ly === 0 || lx === size - 1 || ly === size - 1) return shade(c.color, 0.62);
  const flue = size / 4;
  if (lx >= flue && lx < size - flue && ly >= flue && ly < size - flue) return FLUE_COLOR;
  return shade(c.color, (ly % 3 === 0 ? 1.18 : 1) * (lx < size / 2 ? 1.06 : 0.92));
}

function skylightColor(s: Rect, x: number, y: number): Rgb {
  const lx = x - s.x0;
  const ly = y - s.y0;
  const w = s.x1 - s.x0;
  const h = s.y1 - s.y0;
  if (lx === 0 || ly === 0 || lx === w - 1 || ly === h - 1) return FRAME_COLOR;
  // Big skylights have a cross of frame in the middle.
  if (w >= 10 && (lx === Math.floor(w / 2) || ly === Math.floor(h / 2))) return FRAME_COLOR;
  const diagonal = lx + ly - Math.min(w, h) / 2;
  return diagonal >= 0 && diagonal < 2 ? GLASS_SHINE : GLASS_COLOR;
}

/** A dormer: a small gable roof sticking out of a slope, its ridge running down the slope. */
function dormerColor(roof: HouseRoof, d: Dormer, x: number, y: number): Rgb {
  const style = MATERIALS[roof.material];
  const downX = d.facing === "e" || d.facing === "w";
  const across = downX ? y + 0.5 - (d.y0 + d.y1) / 2 : x + 0.5 - (d.x0 + d.x1) / 2;
  const half = (downX ? d.y1 - d.y0 : d.x1 - d.x0) / 2;
  const onEdge = x === d.x0 || y === d.y0 || x === d.x1 - 1 || y === d.y1 - 1;
  if (onEdge) return shade(roof.color, 0.5);
  if (Math.abs(across) < 1) return shade(roof.color, style.ridge * 1.1);
  const facing: Facing = downX ? (across < 0 ? "n" : "s") : across < 0 ? "w" : "e";
  return shade(roof.color, FACING_LIGHT[facing] * shingleShade(style, x, y, half - Math.abs(across), facing, roof.seed + 1));
}

/** The turret: a round tower with a cone roof, lit from the upper left, with a golden finial on top. */
function turretColor(roof: HouseRoof, t: Turret, x: number, y: number): Rgb | null {
  const dx = x + 0.5 - t.cx;
  const dy = y + 0.5 - t.cy;
  const d = Math.hypot(dx, dy);
  if (d > t.r) return null;
  const color = roof.color;
  if (d > t.r - 1.2) return shade(color, 0.45);
  if (d < 2) return FINIAL_COLOR;
  const lit = (-dx - dy) / (d * Math.SQRT2);
  const ring = Math.floor((t.r - d) / 4);
  const turn = (Math.atan2(dy, dx) / (Math.PI * 2) + 1) * 20 + (ring % 2) / 2;
  const seam = (turn % 1) * ((2 * Math.PI * d) / 20) < 1 || (t.r - d) % 4 < 1;
  return shade(color, (0.9 + 0.25 * lit) * (seam ? 0.72 : 1));
}

/** Color of the roof at world pixel (x, y), which must lie on the house. */
export function roofColor(roof: HouseRoof, x: number, y: number): Rgb {
  if (roof.turret) {
    const c = turretColor(roof, roof.turret, x, y);
    if (c) return c;
  }
  for (const c of roof.chimneys) if (inRect(c, x, y)) return chimneyColor(c, x, y);
  for (const s of roof.skylights) if (inRect(s, x, y)) return skylightColor(s, x, y);
  for (const d of roof.dormers) if (inRect(d, x, y)) return dormerColor(roof, d, x, y);
  for (const e of roof.entrances) if (inRect(e, x, y)) return dormerColor(roof, e, x, y);

  const p = pointAt(roof, x, y);
  if (!p) return roof.color;
  let color = pitchedColor(roof, x, y, p);

  if (roof.moss && valueNoise(x, y, 9, roof.seed) > 0.8 && hash2(x, y, roof.seed + 5) > 0.3) color = mix(color, MOSS_COLOR, 0.45);

  // Shadows of the details, to the lower right.
  const sx = x - SHADOW_OFFSET;
  const sy = y - SHADOW_OFFSET;
  const t = roof.turret;
  if (
    (t && Math.hypot(sx + 0.5 - t.cx, sy + 0.5 - t.cy) <= t.r) ||
    roof.chimneys.some((c) => inRect(c, sx, sy)) ||
    roof.dormers.some((d) => inRect(d, x - 1, y - 1)) ||
    roof.entrances.some((e) => inRect(e, x - 1, y - 1))
  ) {
    color = shade(color, SHADOW_SHADE);
  }

  // The eaves: a dark line along the outside of the house.
  if (!roof.contains(x - 1, y) || !roof.contains(x + 1, y) || !roof.contains(x, y - 1) || !roof.contains(x, y + 1)) {
    color = shade(color, EAVE_SHADE);
  }
  return color;
}

export interface RoofChoice {
  shape: RoofShape;
  material: RoofMaterial;
}

/** The entrance roof and door strip for a door on the given side of its house. */
export function entranceFor({ tiles: t, facing }: DoorSpot): Entrance {
  const S = DOOR_STRIP;
  const R = ENTRANCE_REACH;
  switch (facing) {
    case "s":
      return { x0: t.x0, x1: t.x1, y0: t.y0 - R, y1: t.y1 - S, facing, door: { x0: t.x0, x1: t.x1, y0: t.y1 - S, y1: t.y1 } };
    case "n":
      return { x0: t.x0, x1: t.x1, y0: t.y0 + S, y1: t.y1 + R, facing, door: { x0: t.x0, x1: t.x1, y0: t.y0, y1: t.y0 + S } };
    case "e":
      return { x0: t.x0 - R, x1: t.x1 - S, y0: t.y0, y1: t.y1, facing, door: { x0: t.x1 - S, x1: t.x1, y0: t.y0, y1: t.y1 } };
    case "w":
      return { x0: t.x0 + S, x1: t.x1 + R, y0: t.y0, y1: t.y1, facing, door: { x0: t.x0, x1: t.x0 + S, y0: t.y0, y1: t.y1 } };
  }
}

/**
 * The door strip in front of an entrance, seen from above: the shadow under the entrance roof,
 * the top of the wooden door (planks in a dark frame, a brass knob) and a stone step in front.
 */
function doorColor(e: Entrance, x: number, y: number, seed: number): Rgb {
  const { door, facing } = e;
  const downX = facing === "e" || facing === "w";
  const length = downX ? door.y1 - door.y0 : door.x1 - door.x0;
  const along = downX ? y - door.y0 : x - door.x0;
  // Depth from the entrance roof (0) to the front of the strip (DOOR_STRIP - 1).
  const depth = facing === "s" ? y - door.y0 : facing === "n" ? door.y1 - 1 - y : facing === "e" ? x - door.x0 : door.x1 - 1 - x;
  if (depth === DOOR_STRIP - 1) return shade(hexToRgb(DOOR_STEP_COLOR), 0.92 + hash2(x, y, seed) * 0.14);
  if (depth === 0) return shade(DOOR_FRAME_COLOR, 0.8);
  if (along < 2 || along >= length - 2) return DOOR_FRAME_COLOR;
  if (Math.abs(along + 0.5 - (length / 2 + 4)) < 1 && depth === 2) return DOOR_KNOB_COLOR;
  return shade(hexToRgb(DOOR_COLOR), along % 4 === 1 ? 0.72 : 1 + (hash2(along >> 2, 0, seed) - 0.5) * 0.12);
}

/**
 * Designs the roof of one house: the tiles in `box` for which `inHouse` holds, with an entrance
 * over each of its doors. The shape, material and details follow from the position of the
 * house; `choice` fixes shape and material.
 */
export function designRoof(
  inHouse: (tx: number, ty: number) => boolean,
  box: TileGroup,
  choice?: Partial<RoofChoice>,
  doors: readonly DoorSpot[] = [],
): HouseRoof {
  const seed = Math.floor(hash2(box.x0, box.y0, 4711) * 1e6);
  let n = 0;
  const random = () => hash2(box.x0 * 7 + n, box.y0 * 13 + n++, 4712);
  const pick = <V>(values: readonly V[]) => values[Math.floor(random() * values.length)];

  const r1 = random();
  const shape: RoofShape = choice?.shape ?? (r1 < 0.5 ? "gable" : "hip");
  const r2 = random();
  const material: RoofMaterial = choice?.material ?? (r2 < 0.38 ? "clay" : r2 < 0.62 ? "slate" : r2 < 0.82 ? "shingles" : "thatch");
  const color = hexToRgb(pick(MATERIALS[material].colors));

  const parts: RoofPart[] = maximalRectangles(inHouse, box).map((r) => ({
    x0: r.x0 * T,
    y0: r.y0 * T,
    x1: (r.x1 + 1) * T,
    y1: (r.y1 + 1) * T,
    axis: r.x1 - r.x0 >= r.y1 - r.y0 ? "x" : "y",
  }));

  const contains = (x: number, y: number) => {
    const tx = Math.floor(x / T);
    const ty = Math.floor(y / T);
    return tx >= box.x0 && tx <= box.x1 && ty >= box.y0 && ty <= box.y1 && inHouse(tx, ty);
  };

  const roof: HouseRoof = {
    box,
    shape,
    material,
    color,
    parts,
    chimneys: [],
    dormers: [],
    entrances: doors.map(entranceFor),
    skylights: [],
    turret: null,
    moss: random() < 0.4,
    seed,
    contains,
  };

  // The entrances come first: nothing else may cover them.
  const taken: Rect[] = roof.entrances.map((e) => ({ x0: e.x0 - 4, y0: e.y0 - 4, x1: e.x1 + 4, y1: e.y1 + 4 }));
  const free = (r: Rect, margin: number) =>
    taken.every((o) => r.x1 + margin <= o.x0 || o.x1 + margin <= r.x0 || r.y1 + margin <= o.y0 || o.y1 + margin <= r.y0);
  /** Facing of the roof under all of rect r (grown by margin), if it is one face at least minH above the eaves. */
  const oneFace = (r: Rect, margin: number, minH: number): Facing | null => {
    let facing: Facing | null = null;
    for (let y = r.y0 - margin; y < r.y1 + margin; y++) {
      for (let x = r.x0 - margin; x < r.x1 + margin; x++) {
        const p = pointAt(roof, x, y);
        if (!p || p.h < minH) return null;
        if (facing && p.facing !== facing) return null;
        facing = p.facing;
      }
    }
    return facing;
  };
  const px = { x0: box.x0 * T, y0: box.y0 * T, w: (box.x1 - box.x0 + 1) * T, h: (box.y1 - box.y0 + 1) * T };
  /** Tries random positions for a rect of w x h; returns it (taken) with its facing, or null. */
  const place = (w: number, h: number, margin: number, minH: number, tries = 40) => {
    for (let i = 0; i < tries; i++) {
      const x0 = px.x0 + Math.floor(random() * (px.w - w));
      const y0 = px.y0 + Math.floor(random() * (px.h - h));
      const r = { x0, y0, x1: x0 + w, y1: y0 + h };
      if (!free(r, 4)) continue;
      const facing = oneFace(r, margin, minH);
      if (facing) {
        taken.push(r);
        return { r, facing };
      }
    }
    return null;
  };

  // A round turret in a corner of the house.
  if (random() < 0.35) {
    const r = 22 + Math.floor(random() * 10);
    const corners = [
      [px.x0 + r + 3, px.y0 + r + 3],
      [px.x0 + px.w - r - 3, px.y0 + r + 3],
      [px.x0 + r + 3, px.y0 + px.h - r - 3],
      [px.x0 + px.w - r - 3, px.y0 + px.h - r - 3],
    ];
    const start = Math.floor(random() * 4);
    for (let i = 0; i < 4 && !roof.turret; i++) {
      const [cx, cy] = corners[(start + i) % 4];
      const area = { x0: cx - r - 1, y0: cy - r - 1, x1: cx + r + 1, y1: cy + r + 1 };
      let fits = free(area, 2);
      for (let y = area.y0; y < area.y1 && fits; y++) for (let x = area.x0; x < area.x1 && fits; x++) fits = contains(x, y);
      if (fits) {
        roof.turret = { cx, cy, r };
        taken.push(area);
      }
    }
  }

  const chimneys = 1 + (random() < 0.45 ? 1 : 0);
  for (let i = 0; i < chimneys; i++) {
    const size = random() < 0.5 ? 12 : 14;
    const spot = place(size, size, 2, 8);
    if (spot) roof.chimneys.push({ ...spot.r, color: hexToRgb(pick(BRICK_COLORS)) });
  }

  {
    const dormers = Math.floor(random() * 3);
    for (let i = 0; i < dormers; i++) {
      // Try every facing: the dormer is wide along the eaves and deep up the slope.
      const facing: Facing = pick(["n", "e", "s", "w"] as const);
      const across = facing === "n" || facing === "s";
      const spot = place(across ? 22 : 16, across ? 16 : 22, 1, 4);
      if (spot && spot.facing === facing) roof.dormers.push({ ...spot.r, facing });
      else if (spot) taken.pop();
    }
    if (material !== "thatch" && random() < 0.5) {
      const spot = place(10, 10, 1, 6);
      if (spot) roof.skylights.push(spot.r);
    }
  }
  return roof;
}

export interface HousePlan {
  /** Per tile the index of the roof of its house, for house and door tiles (-1: none). */
  labels: Int32Array;
  roofs: HouseRoof[];
}

const planCache = new WeakMap<GameMap, HousePlan>();

/** Labels the groups of connected tiles of one terrain; returns the bounding box of each group. */
function labelGroups(map: GameMap, terrain: "house" | "door", labels: Int32Array, first: number): TileGroup[] {
  const boxes: TileGroup[] = [];
  map.terrain.forEach((t, start) => {
    if (t !== terrain || labels[start] >= 0) return;
    const id = first + boxes.length;
    const box = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    const stack = [start];
    labels[start] = id;
    while (stack.length > 0) {
      const i = stack.pop()!;
      const x = i % map.width;
      const y = Math.floor(i / map.width);
      box.x0 = Math.min(box.x0, x);
      box.y0 = Math.min(box.y0, y);
      box.x1 = Math.max(box.x1, x);
      box.y1 = Math.max(box.y1, y);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        const j = ny * map.width + nx;
        if (nx >= 0 && ny >= 0 && nx < map.width && ny < map.height && labels[j] < 0 && map.terrain[j] === terrain) {
          labels[j] = id;
          stack.push(j);
        }
      }
    }
    boxes.push(box);
  });
  return boxes;
}

/** The roofs of all houses of a map with the entrances over their doors, and per tile its house. */
export function housePlan(map: GameMap): HousePlan {
  let plan = planCache.get(map);
  if (plan) return plan;
  const W = map.width;
  const labels = new Int32Array(W * map.height).fill(-1);
  const houseBoxes = labelGroups(map, "house", labels, 0);
  const doorLabels = new Int32Array(W * map.height).fill(-1);
  const doorBoxes = labelGroups(map, "door", doorLabels, 0);

  // Every door belongs to the house it touches, and faces away from it.
  const doors: DoorSpot[][] = houseBoxes.map(() => []);
  const doorHouse = doorBoxes.map((b) => {
    for (let ty = b.y0; ty <= b.y1; ty++) {
      for (let tx = b.x0; tx <= b.x1; tx++) {
        for (const [dx, dy, facing] of [[-1, 0, "e"], [1, 0, "w"], [0, -1, "s"], [0, 1, "n"]] as const) {
          const nx = tx + dx;
          const ny = ty + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= map.height) continue;
          const house = labels[ny * W + nx];
          if (house >= 0) {
            doors[house].push({ tiles: { x0: b.x0 * T, y0: b.y0 * T, x1: (b.x1 + 1) * T, y1: (b.y1 + 1) * T }, facing });
            return house;
          }
        }
      }
    }
    return -1;
  });

  const roofs = houseBoxes.map((box, id) =>
    designRoof((tx, ty) => tx >= 0 && ty >= 0 && tx < W && ty < map.height && labels[ty * W + tx] === id, box, undefined, doors[id]),
  );
  doorLabels.forEach((d, i) => {
    if (d >= 0) labels[i] = doorHouse[d];
  });
  plan = { labels, roofs };
  planCache.set(map, plan);
  return plan;
}

/** Paints a house tile: its part of the roof of its house. */
export const housePainter: TilePainter = (map, tileX, tileY, chunk, px0, py0) => {
  const { labels, roofs } = housePlan(map);
  const roof = roofs[labels[tileY * map.width + tileX]];
  for (let y = 0; y < T; y++) {
    for (let x = 0; x < T; x++) {
      setPixel(chunk, px0 + x, py0 + y, ...roofColor(roof, tileX * T + x, tileY * T + y));
    }
  }
};

/** Paints a door tile: the entrance roof of its house over it, and the door and its step in front. */
export const doorPainter: TilePainter = (map, tileX, tileY, chunk, px0, py0) => {
  const { labels, roofs } = housePlan(map);
  const roof = roofs[labels[tileY * map.width + tileX]];
  for (let y = 0; y < T; y++) {
    for (let x = 0; x < T; x++) {
      const wx = tileX * T + x;
      const wy = tileY * T + y;
      const entrance = roof?.entrances.find((e) => inRect(e, wx, wy) || inRect(e.door, wx, wy));
      const color =
        !entrance ? hexToRgb(DOOR_COLOR) // a door without a house
        : inRect(entrance, wx, wy) ? dormerColor(roof, entrance, wx, wy)
        : doorColor(entrance, wx, wy, roof.seed);
      setPixel(chunk, px0 + x, py0 + y, ...color);
    }
  }
};
