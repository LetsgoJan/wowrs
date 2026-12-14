import { LOCK_SYMBOLS, STONE_CARVINGS } from "@wowrs/shared";

/** The puzzles of "The Drowned Bell" (see Quests in docs/DESIGN.md): each player gets its own answers. */

/** The rhyme of the Wizard: a line for each carving of STONE_CARVINGS. */
const VERSE_LINES: Record<(typeof STONE_CARVINGS)[number], string> = {
  Moon: "what pulls the sea and never gets wet",
  Anchor: "what holds a ship that longs to go",
  Gull: "what laughs above the harbour and never smiles",
  Sun: "what drowns every evening and rises dry",
  Fish: "what breathes where no sailor can",
  Bell: "what calls out loud with a tongue of iron",
  Star: "what shows the lost their way, but only in the dark",
  Crab: "what walks away sideways from every quarrel",
  Wave: "what breaks on the shore and is never broken",
};

/** The rhyme about the nine stones, in the order to touch them (indexes in STONE_CARVINGS). */
export function verseText(order: readonly number[]): string {
  const lines = order.map((i) => VERSE_LINES[STONE_CARVINGS[i]]);
  return [
    "To wake a bell that lost its voice, nine stones must feel your hand:",
    `first ${lines[0]},`,
    ...lines.slice(1, -1).map((l) => `then ${l},`),
    `and last ${lines[lines.length - 1]}.`,
  ].join("\n");
}

/** A random order of the numbers 0 to count - 1. */
export function shuffled(count: number, random: () => number): number[] {
  const order = Array.from({ length: count }, (_, i) => i);
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/** Is this the numbers 0 to count - 1, each at most once, `length` of them? */
export function isSelection(value: unknown, count: number, length: number): value is number[] {
  return (
    Array.isArray(value) &&
    value.length === length &&
    new Set(value).size === length &&
    value.every((n) => Number.isInteger(n) && n >= 0 && n < count)
  );
}

/**
 * The three clues about the lock, in the order of CLUE (Corvin, the cove, the pirates): together they give
 * the order of the symbols, and no two of them are enough. With the order A B C D: C is not first,
 * A is right before B, and C is before D.
 */
export function lockClues(order: readonly number[]): string[] {
  const [a, b, c, d] = order.map((i) => LOCK_SYMBOLS[i]);
  return [
    `"Never begin with the ${c}! The cook did, once, and now we have no cook!"`,
    `"For the gunner, who forgets everything: right after the ${a} comes the ${b}. Nothing in between. No, also not lunch."`,
    `"The ${c} goes before the ${d}. Maybe not right before it. If you are reading this and you are not me, shame on you."`,
  ];
}
