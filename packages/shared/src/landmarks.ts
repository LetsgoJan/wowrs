import { tileCenter, type GameMap } from "./map";
import { TOWN_MAP } from "./maps";

/**
 * The landmarks of the starter town (see Starter town in docs/DESIGN.md): objects that are only there to look
 * at and to find the way. Most block like a work object; the campfire does not.
 */

export const LANDMARK_TYPES = ["fountain", "well", "marketStall", "statue", "lighthouse", "campfire", "signpost"] as const;
export type LandmarkType = (typeof LANDMARK_TYPES)[number];

export interface Landmark {
  type: LandmarkType;
  x: number;
  y: number;
  radius: number;
  blocking: boolean;
  /** A signpost: where its road goes, shown above it. */
  label?: string;
}

const RADIUS: Record<LandmarkType, number> = { fountain: 32, well: 16, marketStall: 22, statue: 16, lighthouse: 30, campfire: 16, signpost: 11 };

const at = (type: LandmarkType, tileX: number, tileY: number, label?: string): Landmark => ({
  type,
  x: tileCenter(tileX),
  y: tileCenter(tileY),
  radius: RADIUS[type],
  blocking: type !== "campfire",
  ...(label ? { label } : {}),
});

export const LANDMARKS: readonly Landmark[] = [
  at("fountain", 780, 690),
  at("well", 719, 693),
  at("marketStall", 757, 666),
  at("marketStall", 749, 697),
  at("statue", 879, 678),
  at("lighthouse", 967, 685),
  at("campfire", 550, 713),
  at("signpost", 773, 586, "Stonecrown"),
  at("signpost", 760, 762, "Driftmoor Coast"),
  at("signpost", 698, 693, "Eldergrove"),
  at("signpost", 864, 693, "Beach and pier"),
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
