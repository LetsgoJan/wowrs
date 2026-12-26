import { describe, expect, it } from "vitest";
import { BLOCKING_TERRAINS, TOWN_MAP, type Terrain } from "./index";
import { TILE_SIZE } from "./constants";
import { NPC_TYPES } from "./npcs";
import { zoneAt } from "./zones";

const { width, height, terrain } = TOWN_MAP;
const SIZE = width * height;
const at = (x: number, y: number) => y * width + x;
const name = (i: number) => `${terrain[i]} at ${i % width}, ${Math.floor(i / width)}`;
const beside = (i: number) => [i - 1, i + 1, i - width, i + width];
const creatures = TOWN_MAP.markers.flatMap((m) => {
  const type = NPC_TYPES.find((t) => t.spawnMarker === m.type);
  return type ? [{ type, x: m.tileX, y: m.tileY }] : [];
});

/** The square of the town, and everything within its wall. */
const SQUARE = at(1449, 640);
const town = new Uint8Array(SIZE);
town[SQUARE] = 1;
for (const i of [SQUARE]) {
  const todo = [i];
  while (todo.length > 0) for (const j of beside(todo.pop()!)) if (!town[j] && terrain[j] !== "gate") (town[j] = 1), terrain[j] !== "woodenWall" && todo.push(j);
}
/** The land around the town that is in no zone. */
const own = Uint8Array.from(terrain, (_, i) => {
  const [x, y] = [i % width, Math.floor(i / width)];
  return x > 1300 && x < 1730 && y > 370 && y < 820 && !town[i] && zoneAt("town", x * 10 + 5, y * 10 + 5) === null ? 1 : 0;
});

/** What a ball from the square can cover, with walls on the tiles for which `shut` holds. */
function coveredFromTown(shut: (i: number) => boolean = () => false): Uint8Array {
  const around = [-width - 1, -width, -width + 1, -1, 0, 1, width - 1, width, width + 1];
  const blocked = Uint8Array.from(terrain, (t, i) => (BLOCKING_TERRAINS.has(t) || shut(i) ? 1 : 0));
  const fits = (i: number) => i % width > 0 && i % width < width - 1 && i >= width && i < SIZE - width && around.every((d) => !blocked[i + d]);
  const seen = new Uint8Array(SIZE);
  const covered = new Uint8Array(SIZE);
  const todo = [SQUARE];
  seen[SQUARE] = 1;
  while (todo.length > 0) {
    const i = todo.pop()!;
    for (const d of around) covered[i + d] = 1;
    for (const j of beside(i)) if (!seen[j] && fits(j)) (seen[j] = 1), todo.push(j);
  }
  return covered;
}

/** Where in the land around the town a tile of `a` and a tile of `b` lie next to each other. */
function borders(a: readonly Terrain[], b: readonly Terrain[]): string[] {
  const found: string[] = [];
  for (let i = 0; i < SIZE; i++) if (own[i] && a.includes(terrain[i])) for (const j of beside(i)) if (own[j] && b.includes(terrain[j])) found.push(`${name(i)} | ${terrain[j]}`);
  return found;
}

describe("the land around the town", () => {
  const PALE = ["grass", "lightGrass", "flowerMeadow"] as const;

  // See "Order of landscapes" in docs/DESIGN.md.
  it("has dark grass between pale grass and wood, stone or tundra", () => {
    expect(borders(PALE, ["forest", "birchWood", "pineWood"]).length).toBeLessThan(20);
    expect(borders(PALE, ["stone", "screeSlope", "tundra"])).toEqual([]);
  });

  it("leaves a way for a ball from the town to every creature and every place to work", () => {
    const covered = coveredFromTown();
    const points = TOWN_MAP.markers.filter((m) => own[at(m.tileX, m.tileY)]);
    expect(points.length).toBeGreaterThan(80);
    const shut = points.filter((m) => {
      for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) if (covered[at(m.tileX + a, m.tileY + b)]) return false;
      return true;
    });
    expect(shut.map((m) => `${m.type} ${m.tileX}, ${m.tileY}`)).toEqual([]);
  });
});

describe("the Frost Archers above the town", () => {
  const [CAMP_X, CAMP_Y] = [1545, 515];
  const archers = creatures.filter((c) => c.type.name === "Frost Archer" && Math.hypot(c.x - CAMP_X, c.y - CAMP_Y) < 25);
  /** The way in, on the far side from the town. */
  const inWay = (i: number) => {
    const [x, y] = [(i % width) - CAMP_X, Math.floor(i / width) - CAMP_Y];
    return Math.hypot(x, y) > 22 && Math.hypot(x, y) < 40 && Math.abs(Math.atan2(y, x) - Math.atan2(-22, 30)) < 0.55;
  };

  it("have a wall around them with one way in, away from the town", () => {
    expect(archers.length).toBe(4);
    const [open, shut] = [coveredFromTown(), coveredFromTown(inWay)];
    for (const { x, y } of archers) expect([open[at(x, y)], shut[at(x, y)]]).toEqual([1, 0]);
  });

  it("do not see who walks past outside their wall", () => {
    const outside = coveredFromTown(inWay);
    for (const { type, x, y } of archers) {
      const far = Math.ceil(type.aggroRange / TILE_SIZE);
      for (let b = -far; b <= far; b++) for (let a = -far; a <= far; a++) if (Math.hypot(a, b) <= far) expect(outside[at(x + a, y + b)], `${x + a}, ${y + b}`).toBe(0);
    }
  });
});

describe("the roads around the town", () => {
  const isRoad = (i: number) => terrain[i] === "ground" || terrain[i] === "pier" || terrain[i] === "gate";

  it("lead from the west gate to every place they should, without leaving the road", () => {
    const seen = new Uint8Array(SIZE);
    const todo = [at(1370, 612)];
    expect(isRoad(todo[0])).toBe(true);
    seen[todo[0]] = 1;
    while (todo.length > 0) for (const j of beside(todo.pop()!)) if (!seen[j] && isRoad(j)) (seen[j] = 1), todo.push(j);
    const ends = { "the road west": [1120, 680], "the trail north": [1292, 531], "the south road": [1434, 774], "Goblin Village": [1292, 796], "the Treehouses": [1392, 945], "the starting zone": [1571, 984] };
    for (const [place, [x, y]] of Object.entries(ends)) expect(seen[at(x, y)], place).toBe(1);
  });

  it("cross the river over one bridge, and run into the water nowhere", () => {
    const wet: string[] = [];
    for (let y = 540; y < 900; y++) {
      for (let x = 1050; x < 1450; x++) {
        const i = at(x, y);
        if (terrain[i] !== "ground" || !beside(i).some((j) => terrain[j] === "water" || terrain[j] === "shallowWater")) continue;
        let planks = false;
        for (let b = -6; b <= 6; b++) for (let a = -6; a <= 6; a++) if (terrain[at(x + a, y + b)] === "pier") planks = true;
        if (!planks) wet.push(name(i));
      }
    }
    expect(wet).toEqual([]);
    const seen = new Set<number>();
    let bridges = 0;
    for (let y = 630; y < 720; y++) {
      for (let x = 1130; x < 1300; x++) {
        const start = at(x, y);
        if (terrain[start] !== "pier" || seen.has(start)) continue;
        bridges++;
        seen.add(start);
        for (const i of seen) for (const j of beside(i)) if (terrain[j] === "pier") seen.add(j);
      }
    }
    expect(bridges).toBe(1);
  });

  it("are safe: no creature that lives there sees who walks on the new roads", () => {
    const roads = [
      [[1354, 640], [1323, 656], [1294, 664], [1269, 662], [1231, 640], [1214, 646], [1184, 650], [1154, 668], [1120, 680]],
      [[1292, 531], [1283, 545], [1262, 552], [1240, 561], [1225, 580], [1208, 600], [1194, 616], [1187, 632], [1184, 648]],
      [[1433, 850], [1417, 851], [1398, 853], [1375, 847], [1350, 834], [1325, 841]],
    ];
    const seen: string[] = [];
    for (const road of roads) {
      for (let k = 1; k < road.length; k++) {
        const [[a, b], [c, d]] = [road[k - 1], road[k]];
        for (let t = 0; t <= 1; t += 0.05) {
          const [x, y] = [a + (c - a) * t, b + (d - b) * t];
          for (const npc of creatures) if (Math.hypot(npc.x - x, npc.y - y) < npc.type.aggroRange / TILE_SIZE) seen.push(`${npc.type.name} at ${npc.x}, ${npc.y}`);
        }
      }
    }
    expect([...new Set(seen)]).toEqual([]);
  });
});
