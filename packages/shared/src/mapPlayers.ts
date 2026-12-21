import { INTERIORS, isInterior, type MapId } from "./maps";

/**
 * Other players on the world map (see World map in docs/DESIGN.md): friends, and for developers everybody. The server
 * decides who is in it.
 */

/** A player on the map of the town, at its place there (units; inside a house: at its door). */
export interface MapPlayer {
  name: string;
  x: number;
  y: number;
  friend: boolean;
}

export interface MapPlayersReply {
  type: "mapPlayers";
  /** On the map of the town (also inside its houses), sorted by name. */
  players: MapPlayer[];
  /** In Frelyord, which is not on the map, sorted by name. */
  frelyord: { name: string; friend: boolean }[];
}

/** Where a place is on the map of the town: inside a house at its door; null in Frelyord. */
export function townPlace(mapId: MapId, x: number, y: number): { x: number; y: number } | null {
  if (mapId === "frelyord") return null;
  if (isInterior(mapId)) return { x: INTERIORS[mapId].outside.x, y: INTERIORS[mapId].outside.y };
  return { x, y };
}
