import { INTERIORS, isInterior, type MapId } from "./maps";
import type { PrivateBattle } from "./startingZone";

/**
 * Other players on the world map (see World map in docs/DESIGN.md): friends, and for developers everybody. The server
 * decides who is in it.
 */

/** A player on the map of the town or of Frelyord, at its place there (units; inside a house: at its door). */
export interface MapPlayer {
  name: string;
  x: number;
  y: number;
  friend: boolean;
}

/** A private battle: the id and name of the player in it, and which one it is. */
export interface WatchableBattle {
  id: string;
  name: string;
  kind: PrivateBattle;
}

export interface MapPlayersReply {
  type: "mapPlayers";
  /** On the map of the town (also inside its houses), sorted by name. */
  players: MapPlayer[];
  /** In Frelyord, sorted by name. */
  frelyord: MapPlayer[];
  /** Only for developers: where the living Ancient Ents are, on the map of the town. */
  ents?: { x: number; y: number }[];
  /** Only for developers: the private battles that are going on, to watch with the free camera. */
  battles?: WatchableBattle[];
  /** What the player itself explored of Frelyord, as exploredToText makes it (see explored.ts). */
  explored: string;
}

/** Where a place is on the map of the town: inside a house at its door; null in Frelyord. */
export function townPlace(mapId: MapId, x: number, y: number): { x: number; y: number } | null {
  if (mapId === "frelyord") return null;
  if (isInterior(mapId)) return { x: INTERIORS[mapId].outside.x, y: INTERIORS[mapId].outside.y };
  return { x, y };
}
