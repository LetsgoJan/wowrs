import { it, expect } from "vitest";
import { INTERIOR_IDS, MAPS } from "@wowrs/shared";
import { viewZoom } from "./viewZoom";

it("zooms in 2 times inside the houses, not on the big maps", () => {
  for (const id of INTERIOR_IDS) expect(viewZoom(MAPS[id])).toBe(2);
  expect(viewZoom(MAPS.town)).toBe(1);
  expect(viewZoom(MAPS.frelyord)).toBe(1);
});
