/** De 7 elementen, in de volgorde van toets 1 t/m 7. */
export const ELEMENTS = ["vuur", "lava", "aarde", "natuur", "ijs", "water", "stoom"] as const;

export type Element = (typeof ELEMENTS)[number];

export const ELEMENT_COLORS: Record<Element, string> = {
  vuur: "#e53935", // rood
  lava: "#8b0000", // donkerrood
  aarde: "#8d5524", // bruin
  natuur: "#43a047", // groen
  ijs: "#81d4fa", // lichtblauw
  water: "#1e63d6", // blauw
  stoom: "#9e9e9e", // grijs
};

export function isElement(value: unknown): value is Element {
  return typeof value === "string" && (ELEMENTS as readonly string[]).includes(value);
}

/** Toets "1".."7" -> element, anders null. */
export function elementForKey(key: string): Element | null {
  const index = Number(key) - 1;
  if (!/^[1-7]$/.test(key)) return null;
  return ELEMENTS[index];
}
