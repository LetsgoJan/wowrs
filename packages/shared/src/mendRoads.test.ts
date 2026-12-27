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
      "the north gate": [1449, 498], "the quarry road": [1458, 487], "the road north": [1498, 400], "the east gate": [1560, 611], "the coast road": [1743, 688],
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

  it("fill every gate and go on straight outside it", () => {
    /** The gates: [left, top, right, bottom], and if the road goes through from north to south. */
    const gates = [[1445, 502, 1451, 507, 1], [1445, 692, 1451, 697, 1], [1550, 608, 1555, 614, 0], [1372, 608, 1378, 615, 0]];
    for (const [left, top, right, bottom, northSouth] of gates) {
      const beyond: number[] = [];
      if (northSouth) for (let x = left; x <= right; x++) beyond.push(at(x, top - 1), at(x, top - 2), at(x, bottom + 1), at(x, bottom + 2));
      else for (let y = top; y <= bottom; y++) beyond.push(at(left - 1, y), at(left - 2, y), at(right + 1, y), at(right + 2, y));
      for (const i of beyond) expect(terrain[i], `${i % width}, ${Math.floor(i / width)}`).toBe("ground");
      expect(terrain[at(left, top)]).toBe("gate");
      expect(terrain[at(right, bottom)]).toBe("gate");
    }
  });

  it("meet the bridges over their whole width", () => {
    // The first tiles past both ends of each bridge, in the middle and at both sides.
    const ends = [[1279, 156], [1282, 156], [1285, 156], [1279, 175], [1282, 175], [1285, 175], [1361, 337], [1361, 340], [1390, 336], [1390, 339], [1129, 884], [1132, 884], [1134, 884], [1130, 917], [1134, 917], [1231, 640], [1268, 661]];
    for (const [x, y] of ends) expect(["ground", "stone"], `${x}, ${y}`).toContain(terrain[at(x, y)]);
    // No road ends in the river beside the bridge of Frostpeak.
    for (let x = 1286; x < 1292; x++) for (let y = 154; y < 162; y++) expect(terrain[at(x, y)], `${x}, ${y}`).not.toBe("stone");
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
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if ([...GROUND, "stone"].includes(terrain[i + b * width + a])) near++;
      if (near < 4) spikes.push(`${x}, ${y}`);
    }
    expect(spikes).toEqual([]);
  });

  it("have no loose ends of roads from before", () => {
    const gone = [[1735, 300], [1699, 102], [95, 789], [60, 220], [712, 315], [734, 580], [1787, 1012], [1131, 684], [1075, 867], [1747, 680], [1785, 360], [1890, 325], [1688, 520], [1662, 615]];
    for (const [x, y] of gone) expect(["ground", "stone"], `${x}, ${y}`).not.toContain(terrain[at(x, y)]);
  });
});
