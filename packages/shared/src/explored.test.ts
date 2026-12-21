import { describe, expect, it } from "vitest";
import { TILE_SIZE } from "./constants";
import { EXPLORE_CELL, EXPLORE_RADIUS, emptyExplored, explore, exploredFromText, exploredToText, isExplored } from "./explored";

/** The middle of a cell, in units. */
const middle = (cell: number) => (cell + 0.5) * EXPLORE_CELL * TILE_SIZE;
const count = (e: ReturnType<typeof emptyExplored>) => {
  let n = 0;
  for (let row = 0; row < e.rows; row++) for (let column = 0; column < e.columns; column++) if (isExplored(e, column, row)) n++;
  return n;
};

describe("exploring Frelyord", () => {
  it("cuts the map into cells of 10 x 10 tiles, with nothing explored", () => {
    const e = emptyExplored(800, 800);
    expect([e.columns, e.rows, e.bits.length]).toEqual([80, 80, 800]);
    expect(count(e)).toBe(0);
  });

  it("explores the cells within 50 tiles of the player, for good", () => {
    const e = emptyExplored(800, 800);
    expect(explore(e, middle(40), middle(40))).toBe(true);
    const reach = EXPLORE_RADIUS / EXPLORE_CELL; // 5 cells
    expect(isExplored(e, 40 + reach, 40)).toBe(true);
    expect(isExplored(e, 40 + reach + 1, 40)).toBe(false);
    expect(isExplored(e, 40 + reach, 40 + reach)).toBe(false); // the corner is further than 50 tiles
    expect(count(e)).toBe(81); // the cells of a circle with a radius of 5 cells
    expect(explore(e, middle(40), middle(40))).toBe(false); // nothing new
  });

  it("stops at the edge of the map", () => {
    const e = emptyExplored(800, 800);
    explore(e, 0, 0);
    expect(isExplored(e, 0, 0)).toBe(true);
    expect(isExplored(e, -1, 0)).toBe(false);
  });

  it("is saved and sent as text, and invalid text is nothing explored", () => {
    const e = emptyExplored(800, 800);
    explore(e, middle(10), middle(70));
    const back = exploredFromText(exploredToText(e), 800, 800);
    expect(back.bits).toEqual(e.bits);
    expect(count(exploredFromText("zz", 800, 800))).toBe(0);
    expect(count(exploredFromText(exploredToText(e), 400, 400))).toBe(0); // another size of map
    expect(count(exploredFromText(undefined, 800, 800))).toBe(0);
  });
});
