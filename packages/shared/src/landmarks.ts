import { tileCenter, type GameMap } from "./map";
import { TOWN_MAP } from "./maps";

/**
 * The landmarks of the starter town (see Starter town in docs/DESIGN.md): objects that are only there to look
 * at and to find the way. Most block like a work object; the campfire does not.
 */

export const LANDMARK_TYPES = ["fountain", "well", "marketStall", "lighthouse", "campfire", "signpost"] as const;
export type LandmarkType = (typeof LANDMARK_TYPES)[number];

export interface Landmark {
  type: LandmarkType;
  x: number;
  y: number;
  radius: number;
  blocking: boolean;
  /** A signpost: where its road goes, shown above it. */
  label?: string;
  /** A market stall: which of the looks (its awning and its goods), 0 to MARKET_STALL_LOOKS - 1. */
  look?: number;
  /** A market stall: which way its front faces (radians, 0 is east). */
  facing?: number;
}

/** How many different market stalls there are. */
export const MARKET_STALL_LOOKS = 6;

const RADIUS: Record<LandmarkType, number> = { fountain: 45, well: 16, marketStall: 20, lighthouse: 50, campfire: 16, signpost: 11 };

const at = (type: LandmarkType, tileX: number, tileY: number, label?: string): Landmark => ({
  type,
  x: tileCenter(tileX),
  y: tileCenter(tileY),
  radius: RADIUS[type],
  blocking: type !== "campfire",
  ...(label ? { label } : {}),
});

/** The middle of the square of the town (in units), also of the star in its paving: the fountain stands there. */
export const SQUARE_CENTER = { x: 14495, y: 6135 };

/**
 * The market: stalls on the grass around the square, three between every two streets, facing the square, each with
 * another look than its neighbours. Its middle is half a tile from that of the square: there every stall leaves room to walk by.
 */
const MARKET_CENTER = { x: 14490, y: 6130 };
const MARKET: Landmark[] = [0, 1, 2, 3].flatMap((quarter) =>
  [24, 45, 66].map((degrees, i) => {
    const angle = ((quarter * 90 + degrees) * Math.PI) / 180;
    return {
      type: "marketStall" as const,
      x: Math.round(MARKET_CENTER.x + Math.sin(angle) * 218),
      y: Math.round(MARKET_CENTER.y - Math.cos(angle) * 218),
      radius: RADIUS.marketStall,
      blocking: true,
      look: (quarter * 3 + i) % MARKET_STALL_LOOKS,
      facing: Math.atan2(Math.cos(angle), -Math.sin(angle)),
    };
  }),
);

export const LANDMARKS: readonly Landmark[] = [
  { type: "fountain", ...SQUARE_CENTER, radius: RADIUS.fountain, blocking: true },
  at("well", 1439, 568),
  ...MARKET,
  at("lighthouse", 1928, 454),
  at("campfire", 1612, 713),
  // Just outside the gates, beside the road.
  at("signpost", 1465, 497, "Stonecrown"),
  at("signpost", 1457, 709, "Driftmoor Coast"),
  at("signpost", 1358, 602, "Eldergrove"),
];

export function mapLandmarks(map: GameMap): readonly Landmark[] {
  return map === TOWN_MAP ? LANDMARKS : [];
}

/** The landmarks that balls cannot move through. */
export function landmarkObstacles(map: GameMap): { x: number; y: number; radius: number }[] {
  return mapLandmarks(map)
    .filter((l) => l.blocking)
    .map(({ x, y, radius }) => ({ x, y, radius }));
}
