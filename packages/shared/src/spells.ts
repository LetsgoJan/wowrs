import { ALTAR_RADIUS } from "./constants";
import type { Element } from "./elements";
import type { Marker } from "./map";

/**
 * Elemental spells: the elements a player can switch to. Every spell starts locked; a player
 * unlocks one for good (until they die) by touching the altar of its element. Near the Wizard
 * (a friendly NPC next to the player spawn) every spell is unlocked for as long as they stay.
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
/** The Wizard stands this far from the center of the player spawn tile. */
export const WIZARD_OFFSET = { x: 0, y: -40 };
/** Within this distance of the Wizard (center to center), every spell is unlocked. */
export const WIZARD_RANGE = 50;

/** Does a ball of radius `radius` at (x, y) touch the altar at (altarX, altarY)? */
export function touchesAltar(x: number, y: number, radius: number, altarX: number, altarY: number, tolerance: number): boolean {
  return Math.hypot(x - altarX, y - altarY) <= radius + ALTAR_RADIUS + tolerance;
}
