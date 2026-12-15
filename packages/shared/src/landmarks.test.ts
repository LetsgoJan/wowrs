import { describe, it, expect } from "vitest";
import { BALL_RADIUS } from "./constants";
import { BANKER_PLACE } from "./bank";
import { mapJobNpcs } from "./jobStations";
import { TOWN_MAP, MAPS } from "./maps";
import { playerSpawnPoint } from "./map";
import { isBlockedAt } from "./terrainShape";
import { LANDMARKS, landmarkObstacles, mapLandmarks } from "./landmarks";
import { mapObstacles } from "./workObjects";

describe("the landmarks of the starter town", () => {
  it("are only on the map of the town; all but the campfire block", () => {
    expect(mapLandmarks(MAPS.frelyord)).toEqual([]);
    expect(landmarkObstacles(TOWN_MAP)).toHaveLength(LANDMARKS.length - 1);
    expect(LANDMARKS.find((l) => l.type === "campfire")?.blocking).toBe(false);
  });

  it("stand on open ground, wholly", () => {
    for (const l of LANDMARKS) {
      for (let a = 0; a < 16; a++) {
        const angle = (a / 16) * Math.PI * 2;
        for (const r of [0, l.radius / 2, l.radius]) {
          expect(isBlockedAt(TOWN_MAP, l.x + Math.cos(angle) * r, l.y + Math.sin(angle) * r), `${l.type} at ${l.x}, ${l.y}`).toBe(false);
        }
      }
    }
  });

  it("leave room for a ball between them and every other object, person and spawn", () => {
    const own = new Set(LANDMARKS.map((l) => `${l.x},${l.y}`));
    const others = [
      ...mapObstacles(TOWN_MAP).filter((o) => !own.has(`${o.x},${o.y}`)),
      ...mapJobNpcs(TOWN_MAP).map(({ x, y }) => ({ x, y, radius: BALL_RADIUS })),
      { ...BANKER_PLACE },
      { ...playerSpawnPoint(TOWN_MAP), radius: BALL_RADIUS },
    ];
    for (const l of LANDMARKS) {
      for (const o of others) {
        expect(Math.hypot(l.x - o.x, l.y - o.y), `${l.type} at ${l.x}, ${l.y}`).toBeGreaterThanOrEqual(l.radius + o.radius + 2 * BALL_RADIUS);
      }
    }
  });

  it("signposts say where their road goes", () => {
    expect(LANDMARKS.filter((l) => l.type === "signpost").map((l) => l.label)).toEqual(["Stonecrown", "Driftmoor Coast", "Eldergrove", "Beach and pier"]);
  });
});
