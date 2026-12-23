import { expect, it } from "vitest";
import { insideRect } from "./rect";

it("a point on the left or top edge is inside a rectangle, on the right or bottom edge not", () => {
  const r = { x: 10, y: 20, width: 30, height: 40 };
  expect([insideRect(r, 10, 20), insideRect(r, 39, 59), insideRect(r, 40, 30), insideRect(r, 20, 60), insideRect(r, 9, 30)]).toEqual([true, true, false, false, false]);
});
