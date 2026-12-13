import { describe, it, expect } from "vitest";
import { TILE_SIZE, TOWN_MAP, terrainAt } from "@wowrs/shared";
import { ANCIENT_TREE_RADIUS, ANCIENT_TREE_TUFTS } from "./ancientTree";

describe("the ancient tree", () => {
  it("covers the whole block of forest it stands on", () => {
    const trees = TOWN_MAP.markers.filter((m) => m.type === "ancientTree");
    expect(trees).toHaveLength(1);
    const { tileX, tileY } = trees[0];
    let tiles = 0;
    for (let y = -12; y <= 12; y++) {
      for (let x = -12; x <= 12; x++) {
        if (terrainAt(TOWN_MAP, tileX + x, tileY + y) !== "forest") continue;
        tiles++;
        const covered = ANCIENT_TREE_TUFTS.some((t) => Math.hypot(t.x - x * TILE_SIZE, t.y - y * TILE_SIZE) <= t.radius);
        expect([x, y, covered]).toEqual([x, y, true]);
      }
    }
    expect(tiles).toBeGreaterThan(150);
  });

  it("stays within its radius", () => {
    for (const t of ANCIENT_TREE_TUFTS) expect(Math.hypot(t.x, t.y) + t.radius).toBeLessThanOrEqual(ANCIENT_TREE_RADIUS);
  });
});
