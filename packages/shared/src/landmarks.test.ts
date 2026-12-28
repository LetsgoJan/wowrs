import { describe, it, expect } from "vitest";
import { BALL_RADIUS } from "./constants";
import { mapJobNpcs } from "./jobStations";
import { TOWN_MAP, MAPS } from "./maps";
import { playerSpawnPoint, tileCenter } from "./map";
import { isBlockedAt, terrainAtPoint } from "./terrainShape";
import { LANDMARKS, MARKET_STALL_LOOKS, landmarkObstacles, mapLandmarks } from "./landmarks";
import { TOWN_SCENERY } from "./sceneryPlaces";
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
      { ...playerSpawnPoint(TOWN_MAP), radius: BALL_RADIUS },
      ...TOWN_MAP.markers.filter((m) => m.type === "wizardSpawn").map((m) => ({ x: tileCenter(m.tileX), y: tileCenter(m.tileY), radius: BALL_RADIUS })),
    ];
    for (const l of LANDMARKS) {
      for (const o of others) {
        expect(Math.hypot(l.x - o.x, l.y - o.y), `${l.type} at ${l.x}, ${l.y}`).toBeGreaterThanOrEqual(l.radius + o.radius + 2 * BALL_RADIUS);
      }
      for (const o of LANDMARKS) {
        if (o === l) continue;
        expect(Math.hypot(l.x - o.x, l.y - o.y), `${l.type} at ${l.x}, ${l.y}`).toBeGreaterThanOrEqual(l.radius + o.radius + 2 * BALL_RADIUS);
      }
    }
  });

  it("signposts say where their road goes", () => {
    expect(LANDMARKS.filter((l) => l.type === "signpost").map((l) => l.label)).toEqual(["Stonecrown", "Driftmoor Coast", "Eldergrove"]);
  });

  it("the fountain stands in the middle of the square, with a market of different stalls around it, on the grass", () => {
    const stalls = LANDMARKS.filter((l) => l.type === "marketStall");
    expect(stalls.length).toBeGreaterThanOrEqual(12);
    expect(new Set(stalls.map((l) => l.look)).size).toBe(MARKET_STALL_LOOKS);
    for (let i = 0; i < stalls.length; i++) expect(stalls[i].look).not.toBe(stalls[(i + 1) % stalls.length].look);
    const fountain = LANDMARKS.find((l) => l.type === "fountain")!;
    expect(terrainAtPoint(TOWN_MAP, fountain.x, fountain.y)).toBe("flagstones");
    for (const l of stalls) expect(terrainAtPoint(TOWN_MAP, l.x, l.y)).toBe("lightGrass");
  });

  it("the fountain stands exactly in the middle of the star in the paving", () => {
    const [, middle, spots] = TOWN_SCENERY.find(([name]) => name === "The square")!;
    const [, x, y] = spots.find(([type]) => type === "rosette")!;
    const fountain = LANDMARKS.find((l) => l.type === "fountain")!;
    expect([fountain.x, fountain.y]).toEqual([tileCenter(middle[0] + x), tileCenter(middle[1] + y)]);
  });

  it("the well has a path to the street", () => {
    const well = LANDMARKS.find((l) => l.type === "well")!;
    const tile = { x: Math.floor(well.x / 10), y: Math.floor(well.y / 10) };
    let x = tile.x;
    while (terrainAtPoint(TOWN_MAP, tileCenter(x), tileCenter(tile.y)) === "ground" && x < tile.x + 30) x++;
    expect(x - tile.x).toBeGreaterThan(5);
  });
});
