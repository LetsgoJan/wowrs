import { TILE_SIZE } from "./constants";
import type { MapId } from "./maps";
import { FRELYORD_BIOMES, biomeOutline } from "./frelyordLayout";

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
 * The borders between the zones follow the land, which reaches from one zone into the other. Zones share these lines, so
 * there is no gap and no overlap between them.
 */

/** The Lava Lands and the Fire Lands around them, from the north edge of the map around the great volcanoes and back. */
const LAVA_FIRE: readonly Point[] = [
  [350, 0], [335, 40], [315, 110], [275, 150], [262, 205], [300, 238], [345, 215], [388, 245], [420, 300], [470, 262],
  [520, 268], [570, 300], [618, 262], [632, 190], [660, 160], [690, 110], [712, 60], [668, 30], [640, 0],
];

/** The Fire Lands (north) and the Great Plain (south), from the west edge of the map to the forest. */
const FIRE_PLAIN: readonly Point[] = [
  [0, 262], [38, 222], [78, 218], [92, 262], [118, 300], [140, 345], [142, 395], [112, 440], [120, 466], [180, 452],
  [240, 470], [268, 525], [225, 560], [195, 590], [200, 650], [240, 680], [290, 684],
];

/** The Fire Lands and Eldergrove, from the Great Plain to the mountains. */
const FIRE_ELDERGROVE: readonly Point[] = [
  [290, 684], [345, 665], [362, 625], [395, 590], [436, 560], [438, 480], [440, 425], [490, 428], [530, 455], [575, 470],
  [600, 490], [590, 520], [612, 545], [605, 600], [625, 650], [632, 725], [668, 742], [720, 712], [765, 662], [772, 610],
];

/** The Fire Lands (west) and Stonecrown (east), from the forest to the north edge of the map. */
const FIRE_STONECROWN: readonly Point[] = [
  [772, 610], [750, 560], [765, 500], [748, 430], [712, 360], [700, 320], [740, 300], [775, 345], [800, 330], [848, 268],
  [800, 225], [765, 195], [712, 215], [690, 170], [700, 110], [760, 80], [800, 50], [775, 0],
];

/** The Great Plain (west) and Eldergrove (east), from the Fire Lands to the sea. */
const PLAIN_ELDERGROVE: readonly Point[] = [
  [290, 684], [318, 700], [325, 740], [352, 758], [395, 745], [430, 765], [455, 775], [490, 730], [560, 728], [608, 745],
  [618, 790], [636, 830], [600, 846], [548, 858], [512, 882], [500, 915], [478, 935], [430, 925], [395, 925], [372, 950],
  [350, 975], [345, 1000], [352, 1020], [410, 1030], [425, 1048], [455, 1085], [470, 1250],
];

/** Stonecrown (north) and Eldergrove (south), from the Fire Lands to the land of the town: the forest goes up along the river. */
const STONECROWN_ELDERGROVE: readonly Point[] = [
  [772, 610], [768, 558], [815, 580], [855, 595], [868, 640], [852, 668], [880, 688], [925, 700], [950, 682], [985, 690],
  [1000, 730], [1035, 705], [1075, 735], [1110, 725], [1140, 690], [1160, 640], [1135, 610], [1165, 575], [1180, 545], [1165, 500],
  [1195, 470], [1190, 425], [1215, 385], [1208, 330], [1235, 290], [1275, 285], [1300, 330], [1335, 360], [1305, 400], [1310, 450],
  [1345, 495],
];

/** Stonecrown and Frostpeak, west of the branch of snowy mountains that comes down to the frozen lake: where the snow starts. */
const STONECROWN_FROSTPEAK: readonly Point[] = [
  [898, 0], [905, 60], [930, 90], [925, 150], [945, 170], [985, 185], [1010, 240], [1015, 275], [1045, 240], [1100, 250],
  [1130, 200], [1140, 165], [1215, 170], [1222, 235], [1240, 262], [1280, 276], [1304, 296], [1318, 250], [1335, 205], [1385, 185], [1395, 110],
  [1440, 100], [1455, 180], [1480, 235], [1490, 300], [1478, 345], [1500, 370], [1492, 392],
];

/** Stonecrown and the land of the town: around the quarry. */
const STONECROWN_TOWN: readonly Point[] = [
  [1345, 495], [1362, 470], [1368, 425], [1388, 392], [1425, 385], [1462, 398], [1492, 392],
];

/** Frostpeak and the land of the town: around the frozen lake, and down to the lookout above the town. */
const FROSTPEAK_TOWN: readonly Point[] = [
  [1492, 392], [1530, 384], [1565, 378], [1608, 386], [1632, 415], [1615, 452], [1575, 468], [1522, 474], [1512, 512], [1535, 545],
  [1560, 562],
];

/** Frostpeak and the eastern part of Stonecrown, from the town to the coast. */
const FROSTPEAK_STONECROWN_EAST: readonly Point[] = [
  [1560, 562], [1590, 505], [1632, 460], [1638, 395], [1655, 330], [1650, 300], [1600, 262], [1598, 205], [1650, 185], [1700, 150],
  [1760, 150], [1795, 165], [1815, 200], [1808, 255], [1770, 275], [1755, 305], [1755, 335],
];

/** Frostpeak and the Driftmoor Coast, to the east edge of the map. */
const FROSTPEAK_COAST: readonly Point[] = [
  [1755, 335], [1762, 350], [1800, 365], [1835, 342], [1868, 340], [1885, 312], [1925, 290], [1960, 283],
];

/** The eastern part of Stonecrown and the Driftmoor Coast. */
const STONECROWN_COAST: readonly Point[] = [
  [1755, 335], [1715, 350], [1725, 385], [1700, 400], [1680, 370], [1665, 385], [1655, 430], [1650, 480], [1645, 525], [1655, 560],
  [1660, 600], [1640, 640], [1610, 655],
];

/** The eastern part of Stonecrown and the land of the town. */
const STONECROWN_TOWN_EAST: readonly Point[] = [
  [1560, 562], [1572, 590], [1578, 625], [1610, 655],
];

/** The land of the town and the Driftmoor Coast: around the woodcutter's clearing. */
const TOWN_COAST: readonly Point[] = [
  [1610, 655], [1655, 640], [1690, 655], [1722, 700], [1708, 745], [1690, 790], [1640, 812], [1590, 796], [1545, 772],
];

/** Eldergrove and the land of the town, with the fishing lake. */
const ELDERGROVE_TOWN: readonly Point[] = [
  [1345, 495], [1328, 535], [1320, 556], [1318, 575], [1322, 592], [1317, 622], [1311, 640], [1322, 654], [1345, 668], [1368, 700],
  [1400, 722], [1440, 714], [1482, 716], [1505, 742], [1545, 772],
];

/** Eldergrove and the Driftmoor Coast: around the starting zone, which is all on the side of the coast. */
const ELDERGROVE_COAST: readonly Point[] = [
  [1545, 772], [1525, 791], [1480, 796], [1460, 815], [1454, 835], [1454, 862], [1478, 890], [1470, 905],
];

/** Eldergrove and the Rocky Shore, ending in the sea. */
const ELDERGROVE_SHORE: readonly Point[] = [
  [1470, 905], [1440, 910], [1408, 915], [1400, 960], [1412, 1000], [1370, 1010], [1345, 1040], [1365, 1075], [1340, 1120], [1300, 1125],
  [1272, 1150], [1268, 1200], [1262, 1250],
];

/** The Driftmoor Coast and the Rocky Shore, ending in the sea. */
const COAST_SHORE: readonly Point[] = [
  [1470, 905], [1500, 978], [1545, 981], [1580, 978], [1618, 988], [1640, 1030], [1690, 1048], [1725, 1085], [1770, 1095], [1778, 1140],
  [1760, 1190], [1755, 1250],
];

/** Eldergrove and the Delta Marsh, from sea to sea. */
const ELDERGROVE_MARSH: readonly Point[] = [
  [760, 1250], [755, 1180], [790, 1120], [850, 1095], [915, 1060], [935, 1020], [1000, 1000], [1035, 985], [1075, 1000], [1110, 1010],
  [1145, 1060], [1200, 1062], [1232, 1115], [1240, 1170], [1245, 1250],
];

const reversed = (line: readonly Point[]) => [...line].reverse();

export const ZONES = [
  { name: "Driftmoor Coast", mapId: "town", outline: [...FROSTPEAK_COAST, [1960, 1250], ...reversed(COAST_SHORE), ...reversed(ELDERGROVE_COAST), ...reversed(TOWN_COAST), ...reversed(STONECROWN_COAST)] },
  { name: "Rocky Shore", mapId: "town", outline: [...COAST_SHORE, ...reversed(ELDERGROVE_SHORE)] },
  {
    name: "Eldergrove",
    mapId: "town",
    outline: [
      ...FIRE_ELDERGROVE, ...STONECROWN_ELDERGROVE, ...ELDERGROVE_TOWN, ...ELDERGROVE_COAST, ...ELDERGROVE_SHORE, ...reversed(ELDERGROVE_MARSH), ...reversed(PLAIN_ELDERGROVE),
    ],
  },
  { name: "Delta Marsh", mapId: "town", outline: ELDERGROVE_MARSH },
  { name: "The Great Plain", mapId: "town", outline: [...FIRE_PLAIN, ...PLAIN_ELDERGROVE, [0, 1250]] },
  { name: "Lava Lands", mapId: "town", outline: LAVA_FIRE },
  { name: "Fire Lands", mapId: "town", outline: [[0, 0], ...LAVA_FIRE, ...reversed(FIRE_STONECROWN), ...reversed(FIRE_ELDERGROVE), ...reversed(FIRE_PLAIN)] },
  // Stonecrown has two parts: the branch of Frostpeak comes down between them.
  { name: "Stonecrown", mapId: "town", outline: [...STONECROWN_FROSTPEAK, ...reversed(STONECROWN_TOWN), ...reversed(STONECROWN_ELDERGROVE), ...FIRE_STONECROWN] },
  { name: "Stonecrown", mapId: "town", outline: [...FROSTPEAK_STONECROWN_EAST, ...STONECROWN_COAST, ...reversed(STONECROWN_TOWN_EAST)] },
  {
    name: "Frostpeak",
    mapId: "town",
    outline: [[1960, 0], ...reversed(FROSTPEAK_COAST), ...reversed(FROSTPEAK_STONECROWN_EAST), ...reversed(FROSTPEAK_TOWN), ...reversed(STONECROWN_FROSTPEAK)],
  },
  // Frelyord: every biome is a zone, from the meadow in the middle out to sea (see frelyordLayout.ts).
  ...FRELYORD_BIOMES.map((b, i) => ({ name: b.zone, mapId: "frelyord" as const, outline: biomeOutline(i) })),
] as const satisfies readonly Zone[];
export type ZoneName = (typeof ZONES)[number]["name"];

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

/** The name of the starter town (see Starter town in docs/DESIGN.md). */
export const TOWN_NAME = "Driftmoor";

/**
 * The name of the place (in units) on a map that shows when a player walks in: its zone, or on the
 * map of the town the town itself (with what belongs to it) outside the zones. Null elsewhere.
 */
export function placeNameAt(mapId: MapId, x: number, y: number): string | null {
  return zoneAt(mapId, x, y)?.name ?? (mapId === "town" ? TOWN_NAME : null);
}

/** The zone at a place (in units) on a map, or null. */
export function zoneAt(mapId: MapId, x: number, y: number): (typeof ZONES)[number] | null {
  const tileX = x / TILE_SIZE;
  const tileY = y / TILE_SIZE;
  return ZONES.find((z) => z.mapId === mapId && insideOutline(z.outline, tileX, tileY)) ?? null;
}
