import { TILE_SIZE } from "./constants";
import type { MapId } from "./maps";

/** A named part of a map (see Zones in docs/DESIGN.md): its name shows when a player walks in. */
export interface Zone {
  name: string;
  mapId: MapId;
  /** The tiles of the zone: from (x0, y0) up to, not including, (x1, y1). */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export const ZONES: readonly Zone[] = [
  { name: "Driftmoor Coast", mapId: "town", x0: 490, y0: 832, x1: 980, y1: 1250 },
  { name: "Eldergrove", mapId: "town", x0: 0, y0: 400, x1: 490, y1: 1250 },
  // Two parts with one name: the beach in the corner between them does not belong to it.
  { name: "Stonecrown", mapId: "town", x0: 0, y0: 0, x1: 980, y1: 270 },
  { name: "Stonecrown", mapId: "town", x0: 0, y0: 270, x1: 870, y1: 400 },
];

/** The zone at a place (in units) on a map, or null. */
export function zoneAt(mapId: MapId, x: number, y: number): Zone | null {
  const tileX = x / TILE_SIZE;
  const tileY = y / TILE_SIZE;
  return ZONES.find((z) => z.mapId === mapId && tileX >= z.x0 && tileX < z.x1 && tileY >= z.y0 && tileY < z.y1) ?? null;
}
