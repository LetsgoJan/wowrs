/** The 7 elements, in the order of their keys. */
export const ELEMENTS = ["fire", "lava", "earth", "nature", "ice", "water", "air"] as const;

export type Element = (typeof ELEMENTS)[number];

export const ELEMENT_COLORS: Record<Element, string> = {
  fire: "#e53935", // red
  lava: "#8b0000", // dark red
  earth: "#8d5524", // brown
  nature: "#43a047", // green
  ice: "#81d4fa", // light blue
  water: "#1e63d6", // blue
  air: "#9e9e9e", // grey
};

export function isElement(value: unknown): value is Element {
  return typeof value === "string" && (ELEMENTS as readonly string[]).includes(value);
}

/**
 * Damage bonuses: the element each element is strong (+50%) and good (+25%) against. They form a circle:
 * each is strong against the next one, and good against the two after that.
 */
export const ELEMENT_ADVANTAGES: Record<Element, { strong: Element; good: readonly Element[] }> = {
  fire: { strong: "ice", good: ["earth", "air"] },
  ice: { strong: "earth", good: ["air", "lava"] },
  earth: { strong: "air", good: ["lava", "nature"] },
  air: { strong: "lava", good: ["nature", "water"] },
  lava: { strong: "nature", good: ["water", "fire"] },
  nature: { strong: "water", good: ["fire", "ice"] },
  water: { strong: "fire", good: ["ice", "earth"] },
};

export const STRONG_DAMAGE_MULTIPLIER = 1.5;
export const GOOD_DAMAGE_MULTIPLIER = 1.25;

/** The elements in a circle: each is strong against (+50% damage) the next one, and the last against the first. */
export function elementCircle(first: Element = ELEMENTS[0]): Element[] {
  const circle: Element[] = [first];
  for (;;) {
    const next = ELEMENT_ADVANTAGES[circle[circle.length - 1]].strong;
    if (circle.includes(next)) return circle;
    circle.push(next);
  }
}

/** The elemental spells from left to right on the screen, and on the keys 1 to 7: the circle, from earth on. */
export const SPELL_ORDER: readonly Element[] = elementCircle("earth");

const percent = (multiplier: number) => `${Math.round((multiplier - 1) * 100)}%`;

/** The strong bonuses in words, for next to the picture of the circle (fire at the top, clockwise). */
export const ELEMENT_CIRCLE_TEXT = `The elements stand in a circle. Clockwise from the top: ${elementCircle().join(", ")}. Each of them does ${percent(STRONG_DAMAGE_MULTIPLIER)} more damage to the next one.`;
/** The good bonuses in words, for next to the picture of their rows. */
export const ELEMENT_ROWS_TEXT = `And each does ${percent(GOOD_DAMAGE_MULTIPLIER)} more damage to the two after that. In every row, the element in the middle does more damage to the two on the right, and takes more from the two on the left.`;

/** Damage multiplier of an attacker's element against a defender's element (1, 1.25 or 1.5). */
export function elementDamageMultiplier(attacker: Element, defender: Element): number {
  const advantage = ELEMENT_ADVANTAGES[attacker];
  if (advantage.strong === defender) return STRONG_DAMAGE_MULTIPLIER;
  if (advantage.good.includes(defender)) return GOOD_DAMAGE_MULTIPLIER;
  return 1;
}

export interface ElementMatchups {
  /** Elements this element deals +50% / +25% damage against. */
  strongAgainst: { plus50: Element[]; plus25: Element[] };
  /** Elements that deal +50% / +25% damage against this element. */
  weakAgainst: { plus50: Element[]; plus25: Element[] };
}

/** Strengths and weaknesses of an element, derived from ELEMENT_ADVANTAGES. */
export function elementMatchups(element: Element): ElementMatchups {
  const own = ELEMENT_ADVANTAGES[element];
  return {
    strongAgainst: { plus50: [own.strong], plus25: [...own.good] },
    weakAgainst: {
      plus50: ELEMENTS.filter((e) => ELEMENT_ADVANTAGES[e].strong === element),
      plus25: ELEMENTS.filter((e) => ELEMENT_ADVANTAGES[e].good.includes(element)),
    },
  };
}
