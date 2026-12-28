import type { GameMap } from "./map";
import { mapScenery } from "./scenery";

/** Old stones with worn letters (see Eldergrove in docs/DESIGN.md): whoever stands close reads them. */

/** What each look of an oldPlaque says, line by line. 0: for the first players who defeated the Eldergrove Ancient, only as a hint. */
export const INSCRIPTIONS: readonly (readonly string[])[] = [["SP··DY and AF·T·R", "F·rst to st··l the o·d he·rt of t·e for··t"]];
/** From this close to the middle of the stone (units) the letters can be read. */
export const INSCRIPTION_RANGE = 45;

/** The lines of the stone that can be read from here; null: there is none. */
export function inscriptionNear(map: GameMap, x: number, y: number): readonly string[] | null {
  const stone = mapScenery(map).find((o) => o.type === "oldPlaque" && Math.hypot(o.x - x, o.y - y) <= INSCRIPTION_RANGE);
  return stone ? INSCRIPTIONS[stone.look] : null;
}
