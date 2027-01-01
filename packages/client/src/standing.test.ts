import { MAPS, SCENERY_TYPES, mapScenery, mapWorkObjects, sceneryShape, terrainAt, TILE_SIZE, type GameMap, type Scenery, type WorkState } from "@prymoris/shared";
import { describe, expect, it, vi } from "vitest";
import { forestCover } from "./forestCover";
import { LAYERS, SCENERY_LAYER } from "./scenery/layers";
import { mapStanding, type Standing } from "./standing";

const town = MAPS.town;
const level = (o: Standing) => LAYERS.indexOf(o.layer);
const where = (o: Scenery) => `${o.type} at ${(o.x / TILE_SIZE).toFixed(1)}, ${(o.y / TILE_SIZE).toFixed(1)}`;
/** What people or the land put down, and that is not as high as a tree. */
const lowSolid = mapScenery(town).filter((o) => ["low", "standing"].includes(SCENERY_LAYER[o.type]) && sceneryShape(o).length > 0);

/** Points spread over what an object blocks. */
function* points(o: Scenery): Generator<[number, number]> {
  for (const c of sceneryShape(o)) for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (a * a + b * b <= 4) yield [c.x + (a / 2) * c.radius, c.y + (b / 2) * c.radius];
}
const share = (o: Scenery, is: (x: number, y: number) => boolean) => {
  const all = [...points(o)];
  return all.filter(([x, y]) => is(x, y)).length / all.length;
};

describe("everything that stands on a map", () => {
  it("is drawn from low to high, and nothing is left out", () => {
    for (const map of Object.values(MAPS) as GameMap[]) {
      const levels = mapStanding(map).map(level);
      expect(levels).toEqual([...levels].sort((a, b) => a - b));
    }
    const names = new Set(mapStanding(town).map((o) => o.name));
    for (const type of SCENERY_TYPES) if (type !== "altarFloor") expect(names, type).toContain(type);
    for (const o of mapWorkObjects(town)) expect(names).toContain(o.type);
  });

  it("has trees over logs and huts, and huts over logs", () => {
    const at = (name: string) => mapStanding(town).flatMap((o, i) => (o.name === name ? [i] : []));
    const first = (name: string) => Math.min(...at(name));
    const last = (name: string) => Math.max(...at(name));
    for (const tree of ["choppableTree", "tree", "palm", "deadTree"]) for (const low of ["logPile", "stump", "log", "barrels", "hut", "tent"]) expect(first(tree), `${tree} over ${low}`).toBeGreaterThan(last(low));
    for (const low of ["logPile", "log", "cart"]) expect(first("hut"), low).toBeGreaterThan(last(low));
  });

  it("draws a tree or its stump, never both", () => {
    const tree = mapWorkObjects(town).find((o) => o.type === "choppableTree")!;
    const two = mapStanding(town).filter((o) => o.x === tree.x && o.y === tree.y);
    expect(two.map((o) => o.layer)).toEqual(["low", "crown"]);
    const drawn = (work: WorkState | null) =>
      two.map((o) => {
        const fill = vi.fn();
        o.draw(new Proxy({}, { get: () => fill, set: () => true }) as unknown as CanvasRenderingContext2D, work);
        return fill.mock.calls.length > 0;
      });
    expect(drawn(null)).toEqual([false, true]);
    expect(drawn({ stumps: [{ x: tree.x, y: tree.y }], rocks: [] } as unknown as WorkState)).toEqual([true, false]);
  });

  it("does not stand on a roof", () => {
    expect(lowSolid.filter((o) => share(o, (x, y) => terrainAt(town, Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE)) === "house") > 0).map(where)).toEqual([]);
  });

  it("is not hidden under the trees of a forest", () => {
    const hidden = lowSolid.filter((o) => {
      const [x0, y0, size] = [Math.floor(o.x) - 150, Math.floor(o.y) - 150, 300];
      const cover = forestCover(town, x0, y0, size);
      return cover && share(o, (x, y) => cover.pixels[(Math.floor(y - y0) * size + Math.floor(x - x0)) * 4 + 3] > 0) > 0.6;
    });
    expect(hidden.map(where)).toEqual([]);
  });
});
