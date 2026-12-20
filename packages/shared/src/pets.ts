import { ELEMENTS, type Element } from "./elements";
import { MAX_LEVEL } from "./levels";
import type { PerElement } from "./stats";

/**
 * Pets (see Pets in docs/DESIGN.md): level 99 in an element unlocks the pet of that element. A pet is named by
 * its element; a player has one pet at a time, or none. Pets are only to look at.
 */

/** The element level that unlocks the pet of that element. */
export const PET_LEVEL = MAX_LEVEL;
/** How far behind its player a pet floats (units, from the center of the player to the center of the pet). */
export const PET_FOLLOW_DISTANCE = 20;
/** The size of a pet (units). */
export const PET_RADIUS = 5;

/** Is the pet of this element unlocked with these element levels? */
export function petUnlocked(levels: PerElement, pet: Element): boolean {
  return levels[pet] >= PET_LEVEL;
}

/** The pets unlocked with these element levels, in the order of the elements. */
export function unlockedPets(levels: PerElement): Element[] {
  return ELEMENTS.filter((e) => petUnlocked(levels, e));
}
