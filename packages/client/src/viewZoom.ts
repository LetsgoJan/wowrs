import { INTERIOR_IDS, MAPS, type GameMap } from "@wowrs/shared";

/** Inside a house the camera zooms in (see World and view in docs/DESIGN.md): the world is drawn this many times bigger. */
export const INTERIOR_ZOOM = 2;

const INTERIOR_MAPS: ReadonlySet<GameMap> = new Set(INTERIOR_IDS.map((id) => MAPS[id]));

/** How many times bigger the world is drawn on this map. */
export function viewZoom(map: GameMap): number {
  return INTERIOR_MAPS.has(map) ? INTERIOR_ZOOM : 1;
}
