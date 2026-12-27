import { expect, it } from "vitest";
import type { GameMap, Terrain } from "@prymoris/shared";
import { weathering } from "./masonryTexture";

/** A wall in the middle of one kind of land. */
const wallIn = (land: Terrain): GameMap => {
  const terrain = Array.from({ length: 121 }, (_, i): Terrain => (Math.floor(i / 11) === 5 && i % 11 > 2 && i % 11 < 8 ? "masonry" : land));
  return { width: 11, height: 11, terrain, markers: [] };
};

it("snow lies on walls in the snow, soot on walls in the ash, and nothing on walls in the grass", () => {
  expect(weathering(wallIn("snowyGround"), 5, 5)).toEqual({ snow: 1, soot: 0 });
  expect(weathering(wallIn("ashGround"), 5, 5)).toEqual({ snow: 0, soot: 1 });
  expect(weathering(wallIn("grass"), 5, 5)).toEqual({ snow: 0, soot: 0 });
});
