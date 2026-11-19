/** The 7 elements, in the order of keys 1 to 7. */
export const ELEMENTS = ["fire", "lava", "earth", "nature", "ice", "water", "steam"] as const;

export type Element = (typeof ELEMENTS)[number];

export const ELEMENT_COLORS: Record<Element, string> = {
  fire: "#e53935", // red
  lava: "#8b0000", // dark red
  earth: "#8d5524", // brown
  nature: "#43a047", // green
  ice: "#81d4fa", // light blue
  water: "#1e63d6", // blue
  steam: "#9e9e9e", // grey
};

export function isElement(value: unknown): value is Element {
  return typeof value === "string" && (ELEMENTS as readonly string[]).includes(value);
}

/** Key "1".."7" -> element, otherwise null. */
export function elementForKey(key: string): Element | null {
  const index = Number(key) - 1;
  if (!/^[1-7]$/.test(key)) return null;
  return ELEMENTS[index];
}
