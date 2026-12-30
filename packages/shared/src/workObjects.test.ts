import { describe, it, expect } from "vitest";
import { CREW_INFO, CREW_JOBS } from "./crew/jobs";
import { parseMap, tileCenter } from "./map";
import { TOWN_MAP } from "./maps";
import { BALL_RADIUS } from "./constants";
import { isBlockedAt } from "./terrainShape";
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

  it("every ore rock can be mined from all sides: a player can walk all around it, between it and what lies next to it", () => {
    const room = 2 * BALL_RADIUS + 8;
    const rocks = mapWorkObjects(TOWN_MAP).filter((o) => o.type === "oreRock");
    expect(rocks.length).toBeGreaterThan(0);
    for (const rock of rocks) {
      const at = `the rock at ${rock.x}, ${rock.y}`;
      const tooClose = mapObstacles(TOWN_MAP).filter((o) => (o.x !== rock.x || o.y !== rock.y) && Math.hypot(o.x - rock.x, o.y - rock.y) < rock.radius + room + o.radius);
      expect(tooClose, at).toEqual([]);
      for (let far = rock.radius + 4; far <= rock.radius + room; far += 4) {
        for (let k = 0; k < 32; k++) {
          const angle = (k / 32) * 2 * Math.PI;
          expect(isBlockedAt(TOWN_MAP, rock.x + far * Math.cos(angle), rock.y + far * Math.sin(angle)), at).toBe(false);
        }
      }
    }
  });

  it("names the smithy, kitchen, brewery, bank, General Store, barracks, dev board, news board, boss boards and the roads of the signposts, the areas of the woodcutter, the quarry and the frozen lake, the crew jobs, and the places of the solo bosses", () => {
    const texts = mapPlaceLabels(TOWN_MAP).map((l) => l.text).sort();
    expect(texts).toEqual([...CREW_JOBS.map((job) => CREW_INFO[job].name), "Bank", "Barracks", "Brewery", "Dev board", "Driftmoor Coast", "Eldergrove", ...Array(6).fill("Feedback"), "Frozen lake", "General Store", "Kitchen", "News board", "Quarry", "Smithy", "Stonecrown", "The Bone Pit", "The Living Wire (90)", "The Stopped Hour (100)", "The Tide Hermit (50)", "Woodcutter"].sort());
  });
});
