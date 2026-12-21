import { ALTAR_RADIUS } from "./constants";
import type { Element } from "./elements";
import { tileCenter, type GameMap, type Marker } from "./map";

/**
 * Elemental spells: the elements a player can switch to. Every spell starts locked; a player
 * unlocks one for good (until they die) by touching the altar of its element. Near the Wizard
 * (a friendly NPC on the wizard spawn tile, next to the player spawn) every spell is unlocked for
 * as long as they stay.
 */

/** The element of every altar. */
export const ALTAR_ELEMENTS: Partial<Record<Marker, Element>> = {
  natureAltar: "nature",
  steamAltar: "steam",
  lavaAltar: "lava",
  fireAltar: "fire",
  iceAltar: "ice",
  waterAltar: "water",
  earthAltar: "earth",
};

export const WIZARD_NAME = "Wizard";
/** Within this distance of the Wizard (center to center), every spell is unlocked. */
export const WIZARD_RANGE = 50;
/** What a player is told when it tries to switch to a spell that is locked (key or click). */
export const SPELL_LOCKED_NOTICE = "Change your element at the Wizard.";

/** Does a ball of radius `radius` at (x, y) touch the altar at (altarX, altarY)? */
export function touchesAltar(x: number, y: number, radius: number, altarX: number, altarY: number, tolerance: number): boolean {
  return Math.hypot(x - altarX, y - altarY) <= radius + ALTAR_RADIUS + tolerance;
}

/** The altars of a map: round stones in the center of their tiles, which nothing can move through. */
export function mapAltars(map: GameMap): { x: number; y: number; radius: number; element: Element }[] {
  return map.markers
    .filter((m) => ALTAR_ELEMENTS[m.type] !== undefined)
    .map((m) => ({ x: tileCenter(m.tileX), y: tileCenter(m.tileY), radius: ALTAR_RADIUS, element: ALTAR_ELEMENTS[m.type]! }));
}
