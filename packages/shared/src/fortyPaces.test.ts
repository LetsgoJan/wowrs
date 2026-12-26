import { describe, it, expect } from "vitest";
import { TILE_SIZE } from "./constants";
import { BODY_PLACE, CAPE_LIGHTS, HIGH_LAMP, HOLD_PLACE, WESTERN_LIGHTS, WORN_SPOT, leadingLights, questObstacles, type QuestPlace } from "./fortyPaces";
import { terrainAt, tileCenter } from "./map";
import { TOWN_MAP } from "./maps";

const direction = (from: QuestPlace, to: QuestPlace) => Math.atan2(to.y - from.y, to.x - from.x);

describe("the leading lights", () => {
  it("are two pairs on the map, and nothing moves through the high lamps", () => {
    expect(leadingLights(TOWN_MAP)).toEqual([WESTERN_LIGHTS, CAPE_LIGHTS]);
    expect(WESTERN_LIGHTS).toMatchObject({ high: { x: tileCenter(1482), y: tileCenter(1078) }, low: { x: tileCenter(1472), y: tileCenter(1088) } });
    expect(CAPE_LIGHTS).toMatchObject({ high: { x: tileCenter(1697), y: tileCenter(1200) }, low: { x: tileCenter(1682), y: tileCenter(1194) } });
    expect(questObstacles(TOWN_MAP)).toEqual([WESTERN_LIGHTS.high, CAPE_LIGHTS.high]);
  });

  it("cross in deep water: a ship on the western line can go on along the line of the cape", () => {
    const [a, b] = [WESTERN_LIGHTS, CAPE_LIGHTS].map(({ high, low }) => ({ x: high.x, y: high.y, dx: low.x - high.x, dy: low.y - high.y }));
    const t = ((b.x - a.x) * b.dy - (b.y - a.y) * b.dx) / (a.dx * b.dy - a.dy * b.dx);
    expect(t).toBeGreaterThan(1); // in front of the low lamp
    expect(terrainAt(TOWN_MAP, Math.floor((a.x + t * a.dx) / TILE_SIZE), Math.floor((a.y + t * a.dy) / TILE_SIZE))).toBe("water");
  });

  it("point at the wreck when the low lamp stands on the other worn spot", () => {
    const wrong = direction(HIGH_LAMP, WORN_SPOT);
    expect(wrong).toBeGreaterThan(direction(HIGH_LAMP, HOLD_PLACE));
    expect(wrong).toBeLessThan(direction(HIGH_LAMP, BODY_PLACE));
  });
});
