import { TILE_SIZE } from "./constants";
import type { MapId } from "./maps";

/** A corner of the outline of a zone, in tiles. */
type Point = readonly [x: number, y: number];

/** A named part of a map (see Zones in docs/DESIGN.md): its name shows when a player walks in. */
export interface Zone {
  name: string;
  mapId: MapId;
  /** The corners of its outline, in tiles. A zone can have any shape. */
  outline: readonly Point[];
}

/*
 * The borders between the zones follow the land: mountains that run into the forest, strips of
 * forest that run into the mountains and towards the town. Zones share these lines, so there is
 * no gap and no overlap between them.
 */

/** Stonecrown (north) and Eldergrove (south), from west to east: the foot of the mountains. */
const STONECROWN_ELDERGROVE: readonly Point[] = [
  [0, 512], [35, 508], [58, 490], [72, 468], [88, 466], [100, 490], [122, 512], [138, 534], [152, 550], [168, 540],
  [182, 512], [215, 505], [232, 524], [246, 546], [260, 526], [275, 500], [292, 468], [312, 452], [332, 462], [340, 490],
  [352, 512], [385, 516], [405, 500], [428, 488], [450, 498], [468, 520], [500, 540], [525, 570], [552, 582], [580, 572],
  [600, 548],
];

/** Stonecrown and the land of the town: around the quarry, over the pass and the frozen lake, and along the beach. */
const STONECROWN_TOWN: readonly Point[] = [
  [600, 548], [625, 528], [636, 505], [638, 440], [650, 412], [700, 402], [742, 400], [768, 400], [774, 384], [806, 380],
  [862, 380], [868, 350], [880, 326], [898, 306], [922, 291], [945, 280], [980, 276],
];

/** Eldergrove and the land of the town, from north to south: around the woodcutter's clearing, with two strips towards the town. */
const ELDERGROVE_TOWN: readonly Point[] = [
  [600, 548], [612, 572], [640, 582], [652, 598], [640, 612], [612, 636], [590, 636], [584, 622], [540, 622], [508, 632],
  [494, 650], [482, 682], [486, 712], [498, 745], [490, 772], [500, 792], [545, 803], [590, 797], [618, 788], [648, 780],
  [660, 792], [648, 808],
];

/** Eldergrove and the Driftmoor Coast, from north to south, ending in the sea. */
const ELDERGROVE_DRIFTMOOR: readonly Point[] = [
  [648, 808], [628, 820], [606, 836], [596, 852], [560, 872], [530, 888], [498, 900], [484, 925], [488, 965], [498, 1000],
  [490, 1030], [476, 1052], [480, 1090], [494, 1115], [490, 1140], [482, 1165], [490, 1200], [490, 1250],
];

/** The land of the town and the Driftmoor Coast, from west to east. */
const TOWN_DRIFTMOOR: readonly Point[] = [
  [648, 808], [676, 822], [708, 812], [738, 826], [765, 838], [800, 822], [838, 814], [868, 826], [900, 838], [980, 834],
];

const reversed = (line: readonly Point[]) => [...line].reverse();

export const ZONES: readonly Zone[] = [
  { name: "Driftmoor Coast", mapId: "town", outline: [...TOWN_DRIFTMOOR, [980, 1250], ...reversed(ELDERGROVE_DRIFTMOOR)] },
  { name: "Eldergrove", mapId: "town", outline: [...STONECROWN_ELDERGROVE, ...ELDERGROVE_TOWN, ...ELDERGROVE_DRIFTMOOR, [0, 1250]] },
  { name: "Stonecrown", mapId: "town", outline: [[0, 0], [980, 0], ...reversed(STONECROWN_TOWN), ...reversed(STONECROWN_ELDERGROVE)] },
];

/** Is a place (in tiles) inside an outline? Counts how often a line from the place to the east crosses it. */
export function insideOutline(outline: readonly Point[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [x0, y0] = outline[i];
    const [x1, y1] = outline[j];
    if (y0 > y !== y1 > y && x < x0 + ((y - y0) / (y1 - y0)) * (x1 - x0)) inside = !inside;
  }
  return inside;
}

/** The zone at a place (in units) on a map, or null. */
export function zoneAt(mapId: MapId, x: number, y: number): Zone | null {
  const tileX = x / TILE_SIZE;
  const tileY = y / TILE_SIZE;
  return ZONES.find((z) => z.mapId === mapId && insideOutline(z.outline, tileX, tileY)) ?? null;
}
