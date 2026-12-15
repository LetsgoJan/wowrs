import { describe, it, expect } from "vitest";
import { LOCK_SYMBOLS } from "@wowrs/shared";
import { isSelection, lockClues, shuffled } from "./bellPuzzles";

const permutations = (items: number[]): number[][] =>
  items.length === 0 ? [[]] : items.flatMap((x) => permutations(items.filter((y) => y !== x)).map((rest) => [x, ...rest]));

describe("shuffled", () => {
  it("gives every number once, in an order that depends on chance", () => {
    expect(isSelection(shuffled(9, Math.random), 9, 9)).toBe(true);
    expect(shuffled(4, () => 0)).not.toEqual(shuffled(4, () => 0.99));
  });
});

describe("the clues about the lock", () => {
  // What the three clues tell, for an answer A B C D.
  const rules = ([a, b, c, d]: number[]) => [
    (o: number[]) => o[0] !== c,
    (o: number[]) => o.indexOf(b) === o.indexOf(a) + 1,
    (o: number[]) => o.indexOf(c) < o.indexOf(d),
  ];

  it("have exactly one answer together, and no two of them are enough", () => {
    const all = permutations([0, 1, 2, 3]);
    for (const answer of all) {
      const r = rules(answer);
      expect(all.filter((o) => r.every((ok) => ok(o)))).toEqual([answer]);
      for (let skip = 0; skip < 3; skip++) expect(all.filter((o) => r.every((ok, i) => i === skip || ok(o))).length).toBeGreaterThan(1);
    }
  });

  it("name the symbols of the player's own answer", () => {
    const [rackham, cove, pirates] = lockClues([2, 0, 3, 1]);
    expect(rackham).toContain(`Never begin with the ${LOCK_SYMBOLS[3]}`);
    expect(cove).toContain(`right after the ${LOCK_SYMBOLS[2]} comes the ${LOCK_SYMBOLS[0]}`);
    expect(pirates).toContain(`The ${LOCK_SYMBOLS[3]} goes before the ${LOCK_SYMBOLS[1]}`);
  });
});
