import { ELEMENTS, type Element } from "./elements";

/**
 * Elemental armour (see Equipment in docs/DESIGN.md): for every element a helmet, armour, leggings, gloves and boots.
 * Every worn piece gives 1 armour against its element (see armourDamageFactor). NPCs drop the pieces of their own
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

/** With this much armour against an element half of its damage is left. */
export const ARMOUR_HALF = 100;

/**
 * The part of the damage of an element that is left with this much armour against it: 100 / (100 + armour). Every point
 * lets a player last 1% of its health longer, however much it has already, and the damage never gets to 0.
 */
export function armourDamageFactor(armour: number): number {
  return ARMOUR_HALF / (ARMOUR_HALF + armour);
}

/** How much less damage this much armour gives, for texts: "33%", and "4.8%" below 10. */
export function armourPercentText(armour: number): string {
  const percent = (1 - armourDamageFactor(armour)) * 100;
  return `${percent < 9.95 ? Number(percent.toFixed(1)) : Math.round(percent)}%`;
}

/** The armour that an item gives against each element while it is worn. */
export function armourPoints(item: string): Partial<Record<Element, number>> {
  const armour = armourOf(item);
  return armour ? { [armour.element]: 1 } : {};
}

/** The armour that who wears these items has against this element. */
export function wornArmour(worn: Iterable<string | undefined>, element: Element): number {
  let points = 0;
  for (const item of worn) if (item) points += armourPoints(item)[element] ?? 0;
  return points;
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
