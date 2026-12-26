import { describe, it, expect } from "vitest";
import { ARENA, inArena } from "./arena";
import { TILE_SIZE } from "./constants";
import { tileCenter, terrainAt, walledTiles } from "./map";
import { BARRACKS, BARRACKS_MAP, DOORS, TOWN_MAP } from "./maps";
import { projectileReach } from "./projectiles";

const T = TOWN_MAP;
/** The tiles that can be walked to from the middle of the arena. */
function floor(): Set<number> {
  const seen = new Set<number>();
  const todo = [Math.floor(ARENA.y / TILE_SIZE) * T.width + Math.floor(ARENA.x / TILE_SIZE)];
  while (todo.length > 0) {
    const i = todo.pop()!;
    if (seen.has(i) || ["woodenWall", "door"].includes(T.terrain[i])) continue;
    seen.add(i);
    if (seen.size > 5000) throw new Error("the arena is not closed");
    todo.push(i - 1, i + 1, i - T.width, i + T.width);
  }
  return seen;
}

describe("the arena", () => {
  it("is a closed field of sand without obstacles, over twice the floor of the barracks", () => {
    const tiles = floor();
    expect(new Set([...tiles].map((i) => T.terrain[i]))).toEqual(new Set(["sand"]));
    expect(tiles.size).toBeGreaterThan(2 * 468);
    expect(T.markers.filter((m) => tiles.has(m.tileY * T.width + m.tileX))).toEqual([]);
  });

  it("inArena is true on its whole floor, and nowhere outside its wall", () => {
    const tiles = floor();
    for (const i of tiles) expect(inArena("town", tileCenter(i % T.width), tileCenter(Math.floor(i / T.width)))).toBe(true);
    for (let y = 496; y < 586; y++) {
      for (let x = 1352; x < 1432; x++) {
        if (!inArena("town", tileCenter(x), tileCenter(y)) || tiles.has(y * T.width + x)) continue;
        expect(["woodenWall", "door"], `${x},${y}`).toContain(terrainAt(T, x, y));
      }
    }
    expect(inArena("frelyord", ARENA.x, ARENA.y)).toBe(false);
  });

  it("lies within the wall of the town", () => {
    const walled = walledTiles(T)!;
    expect([...floor()].some((i) => walled[i] !== 1)).toBe(false);
    // All around its wall is town.
    for (const [x, y] of [[1391, 508], [1366, 530], [1417, 530], [1375, 516], [1408, 516]]) expect(walled[y * T.width + x], `${x},${y}`).toBe(1);
  });

  it("is only reached through the back door in the middle of the north wall of the barracks", () => {
    expect([12, 13, 14].map((x) => terrainAt(BARRACKS_MAP, x, 0))).toEqual(["innerDoor", "innerDoor", "innerDoor"]);
    const into = DOORS.filter((d) => inArena(d.to, d.arrive.x, d.arrive.y));
    expect(into).toEqual([{ from: "barracks", ...BARRACKS.back!.inside, to: "town", arrive: BARRACKS.back!.outside.arrive, hint: "Press {action} to enter the arena" }]);
    const out = DOORS.filter((d) => inArena(d.from, d.x, d.y));
    expect(out).toEqual([{ from: "town", ...BARRACKS.back!.outside, to: "barracks", arrive: BARRACKS.back!.inside.arrive, hint: "Press {action} to leave the arena" }]);
    expect(BARRACKS.back!.inside.arrive).toEqual({ x: tileCenter(13), y: tileCenter(2) });
  });

  it("projectiles do not fly over its wall", () => {
    expect(projectileReach(T, [], ARENA.x, ARENA.y, 0, -1, 600, 3)).toBeLessThan(ARENA.radius);
  });
});
