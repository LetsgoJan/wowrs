import { describe, it, expect } from "vitest";
import { parseMap, tileCenter } from "./map";
import { TOWN_MAP } from "./maps";
import { mapObstacles, mapPlaceLabels, mapWorkObjects } from "./workObjects";

const map = (rows: string[]) => parseMap(rows[0].length, rows.length, rows.join(""));

describe("work objects", () => {
  it("stand in the center of their marker tiles, with their job", () => {
    const m = map(["g%g", "gP*", "@&g"]);
    expect(mapWorkObjects(m).map((o) => [o.type, o.job, o.x, o.y])).toEqual([
      ["choppableTree", "woodcutting", tileCenter(1), tileCenter(0)],
      ["oreRock", "mining", tileCenter(2), tileCenter(1)],
      ["iceSpot", "iceSawing", tileCenter(0), tileCenter(2)],
      ["furnace", "smelting", tileCenter(1), tileCenter(2)],
    ]);
  });

  it("the blocking ones are obstacles, like altars; ice spots are not", () => {
    const m = map(["gAg", "gP@", "g%g"]);
    expect(mapObstacles(m)).toEqual([
      { x: tileCenter(1), y: tileCenter(0), radius: 18 },
      { x: tileCenter(1), y: tileCenter(2), radius: 14 },
    ]);
  });

  it("names the smithy, kitchen, brewery, bank, General Store, barracks, arena, dev board, news board and the roads of the signposts, and the areas of the woodcutter, the quarry and the frozen lake", () => {
    const texts = mapPlaceLabels(TOWN_MAP).map((l) => l.text).sort();
    expect(texts).toEqual(["Arena", "Bank", "Barracks", "Brewery", "Dev board", "Driftmoor Coast", "Eldergrove", "Frozen lake", "General Store", "Kitchen", "News board", "Quarry", "Smithy", "Stonecrown", "Woodcutter"]);
  });
});
