import { ELEMENTS, type Element } from "./elements";

/**
 * Elemental armour (see Equipment in docs/DESIGN.md): for every element a helmet, armour, leggings, gloves and boots.
 * Every worn piece gives 1% less combat damage from an opponent of its element. NPCs drop the pieces of their own
 * element, more often the higher their level.
 */

/** The five pieces, with the slot where each is worn. */
export const ARMOUR_PIECES = [
  { piece: "Helmet", slot: "head" },
  { piece: "Armour", slot: "chest" },
  { piece: "Leggings", slot: "legs" },
  { piece: "Gloves", slot: "hands" },
  { piece: "Boots", slot: "feet" },
] as const;
export type ArmourPiece = (typeof ARMOUR_PIECES)[number]["piece"];
export type ArmourSlot = (typeof ARMOUR_PIECES)[number]["slot"];

/** The item of a piece of armour: "fireHelmet", "waterBoots", ... */
export type ArmourItem = `${Element}${ArmourPiece}`;

export const armourItem = (element: Element, piece: ArmourPiece): ArmourItem => `${element}${piece}`;

/** Every piece of elemental armour, element by element. */
export const ARMOUR_ITEMS: readonly ArmourItem[] = ELEMENTS.flatMap((e) => ARMOUR_PIECES.map(({ piece }) => armourItem(e, piece)));

const ARMOUR: ReadonlyMap<string, { element: Element; piece: ArmourPiece; slot: ArmourSlot }> = new Map(
  ELEMENTS.flatMap((element) => ARMOUR_PIECES.map(({ piece, slot }) => [armourItem(element, piece), { element, piece, slot }] as const)),
);

/** The element, piece and slot of a piece of armour, or undefined for any other item. */
export function armourOf(item: string): { element: Element; piece: ArmourPiece; slot: ArmourSlot } | undefined {
  return ARMOUR.get(item);
}

/** How much less combat damage every worn piece gives against an opponent of its element (%). */
export const ARMOUR_DEFENCE_PERCENT = 1;

/** How much less combat damage (%) who wears these items takes from an opponent of this element. */
export function armourDefencePercent(worn: Iterable<string | undefined>, element: Element): number {
  let pieces = 0;
  for (const item of worn) if (item && armourOf(item)?.element === element) pieces++;
  return pieces * ARMOUR_DEFENCE_PERCENT;
}

/** An NPC of this level drops one piece on average every this many levels: level 5 1 in 100, level 50 1 in 10, level 500 always. */
export const ARMOUR_DROP_LEVELS = 500;

/**
 * How many pieces an NPC of this level drops when it is defeated, with `random` from [0, 1): level / ARMOUR_DROP_LEVELS
 * on average. Up to ARMOUR_DROP_LEVELS that is the chance of one piece; above it some pieces are certain, and the
 * rest is the chance of one more.
 */
export function armourDropCount(level: number, random: number): number {
  const average = Math.max(0, level) / ARMOUR_DROP_LEVELS;
  const certain = Math.floor(average);
  return certain + (random < average - certain ? 1 : 0);
}
