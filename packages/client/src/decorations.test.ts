import { describe, it, expect } from "vitest";
import { BLOCKING_TERRAINS, MAPS, TILE_SIZE, WORN_SPOT, terrainAt, worldSize, type GameMap } from "@prymoris/shared";
import {
  DECORATION_CELL,
  LOW_DECORATIONS,
  LOW_MARGIN_TILES,
  MARKER_SPACE,
  OVERHANGING,
  OVERHANG_TILES,
  TREE_DECORATIONS,
  TREE_MARGIN_TILES,
  decorationsNear,
  type Decoration,
} from "./decorations";

const all = (map: GameMap) => {
  const { width, height } = worldSize(map);
  return decorationsNear(map, 0, 0, width, height, 0);
};
const maps = { town: all(MAPS.town), frelyord: all(MAPS.frelyord) };
const isTree = (d: Decoration) => (TREE_DECORATIONS as readonly string[]).includes(d.type);

describe.each(["town", "frelyord"] as const)("the decoration of %s", (id) => {
  const map = MAPS[id];

  it("is there, but in a small part of the cells", () => {
    const cells = (worldSize(map).width / DECORATION_CELL) * (worldSize(map).height / DECORATION_CELL);
    expect(maps[id].length).toBeGreaterThan(500);
    expect(maps[id].length).toBeLessThan(cells * 0.2);
  });

  it("has trees only where nobody can walk, and low decoration only where one can", () => {
    for (const d of maps[id]) {
      const terrain = terrainAt(map, Math.floor(d.x / TILE_SIZE), Math.floor(d.y / TILE_SIZE))!;
      expect(BLOCKING_TERRAINS.has(terrain), `${d.type} on ${terrain}`).toBe(isTree(d));
    }
  });

  it("stays away from other terrain", () => {
    const wrong = maps[id].filter((d) => {
      const tx = Math.floor(d.x / TILE_SIZE);
      const ty = Math.floor(d.y / TILE_SIZE);
      const margin = isTree(d) ? TREE_MARGIN_TILES : LOW_MARGIN_TILES;
      for (let dy = -margin; dy <= margin; dy++) {
        for (let dx = -margin; dx <= margin; dx++) if (terrainAt(map, tx + dx, ty + dy) !== terrainAt(map, tx, ty)) return true;
      }
      return false;
    });
    expect(wrong).toEqual([]);
  });

  it("does not lie under the tree crowns and boulders that hang over an edge", () => {
    const under = maps[id].filter((d) => {
      if (isTree(d)) return false;
      for (let dy = -OVERHANG_TILES; dy <= OVERHANG_TILES; dy++) {
        for (let dx = -OVERHANG_TILES; dx <= OVERHANG_TILES; dx++) {
          const terrain = terrainAt(map, Math.floor(d.x / TILE_SIZE) + dx, Math.floor(d.y / TILE_SIZE) + dy);
          if (terrain && OVERHANGING.has(terrain)) return true;
        }
      }
      return false;
    });
    expect(under).toEqual([]);
  });

  it("keeps spawns, altars and work places free", () => {
    const near = maps[id].filter((d) =>
      map.markers.some((m) => Math.hypot((m.tileX + 0.5) * TILE_SIZE - d.x, (m.tileY + 0.5) * TILE_SIZE - d.y) < MARKER_SPACE),
    );
    expect(near).toEqual([]);
  });
});

it("keeps the worn spot of the quest free", () => {
  expect(maps.town.filter((d) => Math.hypot(d.x - WORN_SPOT.x, d.y - WORN_SPOT.y) < WORN_SPOT.radius + 10)).toEqual([]);
});

it("every type is somewhere on the maps", () => {
  const found = new Set([...maps.town, ...maps.frelyord].map((d) => d.type));
  expect([...LOW_DECORATIONS, ...TREE_DECORATIONS].filter((t) => !found.has(t))).toEqual([]);
});

it("a part of the map has the same decoration as the whole map there", () => {
  const [x, y, size] = [5100, 6500, 1280];
  const inPart = maps.town.filter((d) => d.x >= x && d.x <= x + size && d.y >= y && d.y <= y + size);
  expect(inPart.length).toBeGreaterThan(0);
  expect(decorationsNear(MAPS.town, x, y, size, size, 0)).toEqual(inPart);
});
