import { CHEST_SYMBOLS } from "@wowrs/shared";

/** The puzzles of "The Drowned Bell" (see Quests in docs/DESIGN.md): each player gets its own answers. */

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
 * The three pages of the logbook: together they give the order of the symbols on the chest, and
 * no two of them are enough. With the order A B C D: A is right before B, C is before D, C is not first.
 */
export function logbookPages(order: readonly number[]): string[] {
  const [a, b, c, d] = order.map((i) => CHEST_SYMBOLS[i]);
  return [
    `"...they let me hold the lamp while they locked the chest. First came the ${a}, I think, or it came later, but I know this: right after the ${a} they turned the ${b}, with nothing in between."`,
    `"...asked the captain of the Grey Gull why the ${c} must always be turned before the ${d}. He laughed and said the sea would have it so."`,
    `"...tried it myself while they slept. I began with the ${c} and the lid did not move. It never begins with the ${c}. Then something moved in the sand, and I ran."`,
  ];
}
