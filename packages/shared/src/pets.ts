import { ELEMENTS, type Element } from "./elements";
import { MAX_LEVEL } from "./levels";
import { COMBAT_STYLES, type StyleLevels } from "./combatStyles";

/**
 * Pets (see Pets in docs/DESIGN.md): level 99 in an element in all three combat styles unlocks the pet of that element. A pet is named by
 * its element; a player has one pet at a time, or none. Pets are only to look at.
 */

/** The level in an element, in each of the three combat styles, that unlocks the pet of that element. */
export const PET_LEVEL = MAX_LEVEL;
/** How far behind its player a pet floats (units, from the center of the player to the center of the pet). */
export const PET_FOLLOW_DISTANCE = 20;
/** The size of a pet (units). */
export const PET_RADIUS = 5;

/** Is the pet of this element unlocked with these levels: is the element at PET_LEVEL in melee, ranged and magic? */
export function petUnlocked(levels: StyleLevels, pet: Element): boolean {
  return COMBAT_STYLES.every((style) => levels[style][pet] >= PET_LEVEL);
}

/** The pets unlocked with these levels, in the order of the elements. */
export function unlockedPets(levels: StyleLevels): Element[] {
  return ELEMENTS.filter((e) => petUnlocked(levels, e));
}
