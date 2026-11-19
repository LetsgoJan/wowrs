import { describe, it, expect } from "vitest";
import {
  BALL_RADIUS,
  MAP_LEGEND,
  NPC_TYPES,
  TILE_SIZE,
  WORLD_MAP,
  decodeRle,
  distanceUntilTerrain,
  encodeRle,
  isBlocked,
  parseMap,
  playerSpawnPoint,
  terrainAt,
  tileCenter,
  worldSize,
} from "./index";

/** Map from rows of legend codes (see MAP_LEGEND). */
function mapFromRows(rows: string[]) {
  return parseMap(rows[0].length, rows.length, rows.join(""));
}

describe("map legend", () => {
  it("matches the colors of the map image", () => {
    const colors = Object.fromEntries(MAP_LEGEND.map((l) => [l.item, l.color]));
    expect(colors).toEqual({
      water: "#0072ff",
      ground: "#745e24",
      stone: "#484746",
      rock: "#000000",
      darkGrass: "#093916",
      lightGrass: "#14e70f",
      grass: "#21a81e",
      forest: "#4e4a07",
      natureAltar: "#d900ff",
      goblinSpawn: "#564714",
      frogSpawn: "#bff4b3",
      entSpawn: "#acd4a2",
      playerSpawn: "#e879d6",
    });
  });

  it("has unique single-character, non-digit codes", () => {
    const codes = MAP_LEGEND.map((l) => l.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const c of codes) expect(c).toMatch(/^\D$/);
  });
});

describe("run-length encoding", () => {
  it("round-trips", () => {
    const codes = "wwwwwggrwwwwwwwwwwwwP";
    expect(encodeRle(codes)).toBe("w5g2rw12P");
    expect(decodeRle(encodeRle(codes))).toBe(codes);
    expect(decodeRle("")).toBe("");
  });
});

describe("parseMap", () => {
  it("reads terrain row by row", () => {
    const map = mapFromRows(["wgs", "rdP", "laf"]);
    expect(terrainAt(map, 0, 0)).toBe("water");
    expect(terrainAt(map, 2, 0)).toBe("stone");
    expect(terrainAt(map, 0, 1)).toBe("rock");
    expect(terrainAt(map, 2, 2)).toBe("forest");
    expect(terrainAt(map, 3, 0)).toBeNull();
    expect(terrainAt(map, 0, -1)).toBeNull();
  });

  it("collects markers with their tile position", () => {
    const map = mapFromRows(["gBg", "gPF", "EAg"]);
    expect(map.markers).toEqual([
      { type: "goblinSpawn", tileX: 1, tileY: 0 },
      { type: "playerSpawn", tileX: 1, tileY: 1 },
      { type: "frogSpawn", tileX: 2, tileY: 1 },
      { type: "entSpawn", tileX: 0, tileY: 2 },
      { type: "natureAltar", tileX: 1, tileY: 2 },
    ]);
  });

  it("gives a marker tile the most common terrain around it", () => {
    const map = mapFromRows(["ddg", "dBg", "dPg"]);
    expect(terrainAt(map, 1, 1)).toBe("darkGrass");
  });

  it("breaks ties in TERRAINS order and ignores other markers", () => {
    const map = mapFromRows(["aBw", "PEE"]);
    // Neighbours of the Goblin spawn: grass, water, the player spawn and two Ent spawns.
    expect(terrainAt(map, 1, 0)).toBe("water");
  });

  it("uses ground for a marker with no terrain around it", () => {
    expect(terrainAt(mapFromRows(["P"]), 0, 0)).toBe("ground");
  });

  it("rejects wrong sizes, unknown codes and a missing or double player spawn", () => {
    expect(() => parseMap(2, 2, "gggP!")).toThrow();
    expect(() => parseMap(2, 1, "gx")).toThrow(/unknown/);
    expect(() => mapFromRows(["gg"])).toThrow(/player spawn/);
    expect(() => mapFromRows(["PP"])).toThrow(/player spawn/);
  });
});

describe("map geometry", () => {
  it("blocks water, rock and forest, nothing else and nothing outside the map", () => {
    const map = mapFromRows(["wrfgsdlaP"]);
    expect([...Array(9).keys()].map((x) => isBlocked(map, x, 0))).toEqual([
      true, true, true, false, false, false, false, false, false,
    ]);
    expect(isBlocked(map, -1, 0)).toBe(false);
  });

  it("measures the world and the player spawn point in units", () => {
    const map = mapFromRows(["ggg", "ggP"]);
    expect(worldSize(map)).toEqual({ width: 3 * TILE_SIZE, height: 2 * TILE_SIZE });
    expect(playerSpawnPoint(map)).toEqual({ x: tileCenter(2), y: tileCenter(1) });
    expect(tileCenter(2)).toBe(2.5 * TILE_SIZE);
  });
});

describe("distanceUntilTerrain", () => {
  // A rock wall in column 10, open ground elsewhere.
  const rows = Array.from({ length: 20 }, (_, y) => "g".repeat(10) + "r" + "g".repeat(9) + (y === 19 ? "P" : "g"));
  const map = mapFromRows(rows);
  const wall = 10 * TILE_SIZE; // left edge of the wall

  it("is the gap when moving straight at a wall", () => {
    expect(distanceUntilTerrain(map, 50, 100, 1, 0, 1000)).toBeCloseTo(wall - BALL_RADIUS - 50);
  });

  it("is limited to the max distance", () => {
    expect(distanceUntilTerrain(map, 50, 100, 1, 0, 5)).toBe(5);
  });

  it("is the max distance when moving away or along the wall", () => {
    const x = wall - BALL_RADIUS;
    expect(distanceUntilTerrain(map, x, 100, -1, 0, 20)).toBe(20);
    expect(distanceUntilTerrain(map, x, 100, 0, 1, 20)).toBe(20);
    expect(distanceUntilTerrain(map, x, 100, 0, -1, 20)).toBe(20);
  });

  it("is 0 when touching the wall and moving into it", () => {
    expect(distanceUntilTerrain(map, wall - BALL_RADIUS, 100, 1, 0, 20)).toBe(0);
  });

  it("works from the other side", () => {
    const right = wall + TILE_SIZE;
    expect(distanceUntilTerrain(map, right + 30, 100, -1, 0, 1000)).toBeCloseTo(30 - BALL_RADIUS);
  });

  it("uses the round shape of the ball against a tile corner", () => {
    // A single rock tile at (5, 5); the ball passes 6 units next to its row band.
    const single = mapFromRows(
      Array.from({ length: 10 }, (_, y) => (y === 5 ? "gggggrgggg" : y === 9 ? "gggggggggP" : "gggggggggg")),
    );
    const offset = 6;
    const y = 6 * TILE_SIZE + offset; // below the rock's row
    const reach = Math.sqrt(BALL_RADIUS ** 2 - offset ** 2);
    expect(distanceUntilTerrain(single, 10, y, 1, 0, 1000)).toBeCloseTo(5 * TILE_SIZE - reach - 10);
    // Further than a radius away: no contact.
    expect(distanceUntilTerrain(single, 10, 6 * TILE_SIZE + BALL_RADIUS, 1, 0, 1000)).toBe(1000);
  });

  it("works vertically", () => {
    const floor = mapFromRows(["gggg", "gggg", "gggg", "gggg", "gggg", "rrrP"]);
    expect(distanceUntilTerrain(floor, 15, 15, 0, 1, 1000)).toBeCloseTo(50 - BALL_RADIUS - 15);
  });
});

describe("WORLD_MAP", () => {
  const count = (type: string) => WORLD_MAP.markers.filter((m) => m.type === type).length;

  it("is generated from docs/map.png: 800 x 800 tiles", () => {
    expect(WORLD_MAP.width).toBe(800);
    expect(WORLD_MAP.height).toBe(800);
  });

  it("has the spawns and the nature altar of the map image", () => {
    expect(count("playerSpawn")).toBe(1);
    expect(count("natureAltar")).toBe(1);
    expect(count("goblinSpawn")).toBe(21);
    expect(count("frogSpawn")).toBe(4);
    expect(count("entSpawn")).toBe(11);
  });

  it("has a spawn marker for every NPC type", () => {
    for (const t of NPC_TYPES) expect(count(t.spawnMarker)).toBeGreaterThan(0);
  });

  it("does not put the player spawn on blocking terrain", () => {
    const spawn = WORLD_MAP.markers.find((m) => m.type === "playerSpawn")!;
    expect(isBlocked(WORLD_MAP, spawn.tileX, spawn.tileY)).toBe(false);
  });
});
