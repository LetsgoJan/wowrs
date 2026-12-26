import { describe, expect, it } from "vitest";
import { TOWN_MAP, type Terrain } from "./index";

const { width, height, terrain } = TOWN_MAP;
const at = (x: number, y: number) => y * width + x;
const beside = (i: number) => [i - 1, i + 1, i - width, i + width];
const GROUND: readonly Terrain[] = ["ground", "pier", "gate"];

/** Every tile that is reached from here without leaving these kinds of land. */
function over(kinds: readonly Terrain[], [x, y]: readonly [number, number]): Set<number> {
  expect(kinds, `${x}, ${y}`).toContain(terrain[at(x, y)]);
  const seen = new Set([at(x, y)]);
  for (const i of seen) for (const j of beside(i)) if (kinds.includes(terrain[j])) seen.add(j);
  return seen;
}

describe("the roads of the town map (see scripts/mendRoads.cjs)", () => {
  const roads = over(GROUND, [1449, 690]);

  it("go on without gaps", () => {
    const places = {
      "the north gate": [1449, 498], "the quarry road": [1458, 487], "the road north": [1498, 400], "the east gate": [1559, 615], "the coast road": [1743, 688],
      "the trail from the Ruin": [1058, 697], "the pass": [985, 425], "the Fire Lands": [800, 250], "the Lone Oak": [87, 560], "the starting zone": [1571, 984],
      "the Treehouses": [1254, 1006], "the bridge of the crocodiles": [1157, 1024],
    } as const;
    for (const [place, [x, y]] of Object.entries(places)) expect(roads.has(at(x, y)), place).toBe(true);
    const north = over([...GROUND, "stone"], [1449, 690]);
    const stone = { "the road through the snow": [1700, 108], "the tundra": [1774, 151], "the coast road in the north": [1722, 308], "the lake": [1390, 264], "the forest lake": [1296, 345], "the mine": [1084, 308] } as const;
    for (const [place, [x, y]] of Object.entries(stone)) expect(north.has(at(x, y)), place).toBe(true);
    // The road through the snow, without the way around.
    const snow = over(["stone"], [1700, 108]);
    expect(snow.has(at(1789, 162))).toBe(true);
  });

  it("do not run onto the ice", () => {
    const icy: string[] = [];
    for (let i = width; i < width * (height - 1); i++) {
      if (roads.has(i) && terrain[i] === "ground" && beside(i).some((j) => terrain[j] === "frozenLake")) icy.push(`${i % width}, ${Math.floor(i / width)}`);
    }
    expect(icy).toEqual([]);
  });

  it("have no spikes", () => {
    /** The town and the villages with their narrow paths, and the trails that fade out: [left, top, right, bottom]. */
    const other = [[1360, 498, 1558, 698], [1796, 930, 1890, 1010], [530, 885, 580, 930], [925, 0, 1035, 34], [1022, 294, 1070, 322], [755, 236, 792, 256], [720, 690, 742, 730], [860, 958, 886, 1000], [1150, 1062, 1168, 1086]];
    const spikes: string[] = [];
    for (const i of roads) {
      const [x, y] = [i % width, Math.floor(i / width)];
      if (terrain[i] !== "ground" || other.some(([left, top, right, bottom]) => x >= left && x <= right && y >= top && y <= bottom)) continue;
      let near = 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (GROUND.includes(terrain[i + b * width + a])) near++;
      if (near < 4) spikes.push(`${x}, ${y}`);
    }
    expect(spikes).toEqual([]);
  });

  it("have no loose ends of roads from before", () => {
    const gone = [[1735, 300], [1699, 102], [95, 789], [60, 220], [712, 315], [734, 580], [1787, 1012], [1131, 684], [1075, 867], [1747, 680], [1785, 360], [1890, 325], [1688, 520], [1662, 615]];
    for (const [x, y] of gone) expect(["ground", "stone"], `${x}, ${y}`).not.toContain(terrain[at(x, y)]);
  });
});
