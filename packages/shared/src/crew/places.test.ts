import { describe, expect, it } from "vitest";
import { BALL_RADIUS, TILE_SIZE } from "../constants";
import { JOB_START_RANGE } from "../jobs";
import { BLOCKING_TERRAINS } from "../map";
import { TOWN_MAP } from "../maps";
import { SOLO_PLACES } from "../solo/places";
import { TOWN_SCENERY } from "../sceneryPlaces";
import { mapObstacles } from "../workObjects";
import { CREW_JOBS } from "./jobs";
import { CREW_PLACES, crewHint } from "./places";

describe("the places of the crew jobs", () => {
  it("each have a thing of that place", () => {
    for (const { at, x, y } of Object.values(CREW_PLACES)) {
      const [, [cx, cy], spots] = TOWN_SCENERY.find(([name]) => name === at)!;
      const near = Math.min(...spots.map(([, a, b]) => Math.hypot((cx + a + 0.5) * TILE_SIZE - x, (cy + b + 0.5) * TILE_SIZE - y)));
      expect(near, at).toBeLessThan(TILE_SIZE * 8);
    }
  });

  it("have room for a whole crew where E works, within reach of the town", () => {
    const { width, height, terrain, markers } = TOWN_MAP;
    const free = new Uint8Array(width * height);
    for (let y = 1; y < height; y++) for (let x = 1; x < width; x++) if ([0, 1, width, width + 1].every((d) => !BLOCKING_TERRAINS.has(terrain[y * width + x - d]))) free[y * width + x] = 1;
    for (const o of mapObstacles(TOWN_MAP)) {
      const r = o.radius + BALL_RADIUS - 0.5;
      for (let y = Math.ceil((o.y - r) / TILE_SIZE); y * TILE_SIZE <= o.y + r; y++) for (let x = Math.ceil((o.x - r) / TILE_SIZE); x * TILE_SIZE <= o.x + r; x++) if (Math.hypot(x * TILE_SIZE - o.x, y * TILE_SIZE - o.y) < r) free[y * width + x] = 0;
    }
    const spawn = markers.find((m) => m.type === "playerSpawn")!;
    const line = [spawn.tileY * width + spawn.tileX];
    const seen = new Uint8Array(width * height);
    seen[line[0]] = 1;
    for (let k = 0; k < line.length; k++) for (const j of [line[k] - 1, line[k] + 1, line[k] - width, line[k] + width]) if (free[j] && !seen[j]) (seen[j] = 1), line.push(j);
    const room = CREW_JOBS.map((job) => {
      const p = CREW_PLACES[job];
      let spots = 0;
      for (let y = Math.floor(p.y / TILE_SIZE) - 12; y < p.y / TILE_SIZE + 12; y++) for (let x = Math.floor(p.x / TILE_SIZE) - 12; x < p.x / TILE_SIZE + 12; x++) if (seen[y * width + x] && Math.hypot(x * TILE_SIZE - p.x, y * TILE_SIZE - p.y) <= p.radius + JOB_START_RANGE) spots++;
      return [job, spots] as const;
    });
    expect(room.filter(([, spots]) => spots < 16)).toEqual([]);
  });

  it("lie apart from each other and from the solo bosses", () => {
    const far = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y) / TILE_SIZE;
    for (const a of CREW_JOBS) {
      for (const b of CREW_JOBS) if (a !== b) expect(far(CREW_PLACES[a], CREW_PLACES[b])).toBeGreaterThan(350);
      for (const boss of Object.values(SOLO_PLACES)) expect(far(CREW_PLACES[a], boss)).toBeGreaterThan(200);
    }
  });

  it("tell what E does, and how many wait", () => {
    expect(crewHint("whip", 0, false)).toBe("Press {action} to tie yourself to the rope (2 to 4 players)");
    expect(crewHint("whip", 1, false)).toContain("(1 waiting)");
    expect(crewHint("whip", 1, true)).toContain("You wait");
    expect(crewHint("whip", 3, true)).toBe("Press {action} to begin with the 3 of you");
  });
});
