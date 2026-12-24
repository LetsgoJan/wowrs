import { describe, it, expect } from "vitest";
import { isBlocked, terrainAt, tileCenter } from "./map";
import { MAPS, TOWN_MAP } from "./maps";
import { NPC_TYPES, MOUNTAIN_NPCS } from "./npcs";
import { TOWN_NAME, ZONES, insideOutline, placeNameAt, zoneAt } from "./zones";

/** Tile columns in the tests of the Driftmoor Coast count from here, about its west edge. */
const EAST = 490;
/** Tile rows in these tests count from here, where the pass enters Stonecrown. */
const NORTH = 400;
/** The index of a tile in what reachable() returns. */
const tileAt = (x: number, y: number) => (NORTH + y) * TOWN_MAP.width + x;

/** The tiles a player can walk to from the player spawn of the town, without stepping on `closed` tiles. */
function reachable(closed: (x: number, y: number) => boolean = () => false): Uint8Array {
  const { width, height } = TOWN_MAP;
  const seen = new Uint8Array(width * height);
  const spawn = TOWN_MAP.markers.find((m) => m.type === "playerSpawn")!;
  const queue = [[spawn.tileX, spawn.tileY]];
  seen[spawn.tileY * width + spawn.tileX] = 1;
  while (queue.length > 0) {
    const [x, y] = queue.pop()!;
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      if (nx < 0 || ny < 0 || nx >= width || ny >= height || seen[ny * width + nx] || isBlocked(TOWN_MAP, nx, ny) || closed(nx, ny)) continue;
      seen[ny * width + nx] = 1;
      queue.push([nx, ny]);
    }
  }
  return seen;
}

/** The name of the zone a tile is in, or undefined. */
const zoneOf = (tileX: number, tileY: number) => zoneAt("town", tileCenter(tileX), tileCenter(tileY))?.name;

/** The two zones of the mountains. */
const MOUNTAINS = ["Stonecrown", "Frostpeak"];

/** Per zone (or zones together, with a comma) of the town map: 1 for each of its tiles at the edge (next to a tile outside the zone). Worked out once, as it takes a while. */
const borders = new Map<string, Uint8Array>();
function borderOf(zone: string): Uint8Array {
  const known = borders.get(zone);
  if (known) return known;
  const { width, height } = TOWN_MAP;
  const outlines = ZONES.filter((z) => zone.split(",").includes(z.name)).map((z) => z.outline);
  const inside = Uint8Array.from({ length: width * height }, (_, i) => Number(outlines.some((o) => insideOutline(o, (i % width) + 0.5, Math.floor(i / width) + 0.5))));
  const border = inside.map((v, i) => Number(v === 1 && [i - 1, i + 1, i - width, i + width].some((j) => inside[j] === 0)));
  borders.set(zone, border);
  return border;
}

/** The NPC spawns of a zone, with their NPC. */
const spawnsOf = (zone: string) =>
  TOWN_MAP.markers
    .filter((m) => zoneOf(m.tileX, m.tileY) === zone)
    .flatMap((m) => NPC_TYPES.filter((t) => t.spawnMarker === m.type).map((npc) => ({ ...m, npc })));

describe("zones", () => {
  it("lie on their map and do not overlap", () => {
    for (const z of ZONES) {
      for (const [x, y] of z.outline) expect([x, y, x >= 0 && x <= MAPS[z.mapId].width && y >= 0 && y <= MAPS[z.mapId].height]).toEqual([x, y, true]);
    }
    let overlap = 0;
    for (let y = 0; y < TOWN_MAP.height; y += 2) {
      for (let x = 0; x < TOWN_MAP.width; x += 2) if (ZONES.filter((z) => z.mapId === "town" && insideOutline(z.outline, x + 0.5, y + 0.5)).length > 1) overlap++;
    }
    expect(overlap).toBe(0);
  });

  it("the Driftmoor Coast is south of the town, only on that map", () => {
    expect(zoneAt("town", tileCenter(EAST + 276), tileCenter(NORTH + 600))?.name).toBe("Driftmoor Coast");
    expect(zoneAt("town", tileCenter(EAST + 276), tileCenter(NORTH + 287))).toBeNull(); // the town square
    expect(zoneAt("frelyord", tileCenter(EAST + 276), tileCenter(NORTH + 600))).toBeNull();
  });

  it("outside the zones the map of the town is the town, Driftmoor; Frelyord has no name outside zones", () => {
    expect(placeNameAt("town", tileCenter(EAST + 276), tileCenter(NORTH + 287))).toBe(TOWN_NAME);
    expect(TOWN_NAME).toBe("Driftmoor");
    expect(placeNameAt("town", tileCenter(EAST + 276), tileCenter(NORTH + 600))).toBe("Driftmoor Coast");
    expect(placeNameAt("frelyord", tileCenter(100), tileCenter(100))).toBeNull();
  });
});

describe("the town map", () => {
  it("has room for a ball on the way to every NPC, job and place: no passage is narrower than a ball", () => {
    const { width, height, markers } = TOWN_MAP;
    // A ball is 2 tiles wide: it fits with its center on the corner between 4 free tiles.
    const fits = (x: number, y: number) => x >= 0 && y >= 0 && x < width - 1 && y < height - 1 && ![[0, 0], [1, 0], [0, 1], [1, 1]].some(([dx, dy]) => isBlocked(TOWN_MAP, x + dx, y + dy));
    const seen = new Uint8Array(width * height);
    const spawn = markers.find((m) => m.type === "playerSpawn")!;
    const queue = [[spawn.tileX, spawn.tileY]];
    while (queue.length > 0) {
      const [x, y] = queue.pop()!;
      if (!fits(x, y) || seen[y * width + x]) continue;
      seen[y * width + x] = 1;
      queue.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }
    const reached = (x: number, y: number) => [[0, 0], [-1, 0], [0, -1], [-1, -1]].some(([dx, dy]) => seen[(y + dy) * width + x + dx] === 1);
    for (const m of markers.filter((m) => !isBlocked(TOWN_MAP, m.tileX, m.tileY))) expect([m.type, m.tileX, m.tileY, reached(m.tileX, m.tileY)]).toEqual([m.type, m.tileX, m.tileY, true]);
    // The ancient tree, the lake and its island, the lumber camp, the ruin, the swamp, the way out of the starting zone, the lamps on the cape, the beach of the wreck, the mine and the glacier.
    for (const [x, y] of [[300, 830], [308, 622], [334, 586], [438, 590], [52, 656], [71, 918], [588, 960], [711, 1192], [581, 1066], [52, 309], [148, 112]]) {
      expect([x, y, reached(x, y)]).toEqual([x, y, true]);
    }
  });
});

describe("the river", () => {
  it("has a ford where the roads cross it", () => {
    for (const [x, y] of [[385, 338], [266, 656], [265, 1007]]) expect([x, y, terrainAt(TOWN_MAP, x, y)]).toEqual([x, y, "shallowWater"]);
  });

  it("runs from the mountain lake through the forest lake to the sea", () => {
    const { width, height } = TOWN_MAP;
    const wet = (x: number, y: number) => ["water", "shallowWater"].includes(terrainAt(TOWN_MAP, x, y) ?? "");
    const seen = new Uint8Array(width * height);
    const queue = [[400, 236]];
    while (queue.length > 0) {
      const [x, y] = queue.pop()!;
      if (x < 0 || y < 0 || x >= width || y >= height || seen[y * width + x] || !wet(x, y)) continue;
      seen[y * width + x] = 1;
      queue.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }
    expect([seen[590 * width + 300], seen[1240 * width + 20]]).toEqual([1, 1]);
  });
});

describe("the ponds", () => {
  it("are deep water: shallow water only lies along deep water (shores, fords and sandbanks)", () => {
    const { width, height } = TOWN_MAP;
    const around = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    const seen = new Uint8Array(width * height);
    const shallowPonds: number[][] = [];
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (seen[y * width + x] || terrainAt(TOWN_MAP, x, y) !== "shallowWater") continue;
        let touchesDeep = false;
        const queue = [[x, y]];
        seen[y * width + x] = 1;
        while (queue.length > 0) {
          const [cx, cy] = queue.pop()!;
          for (const [dx, dy] of around) {
            const [nx, ny] = [cx + dx, cy + dy];
            const t = terrainAt(TOWN_MAP, nx, ny);
            if (t === "water") touchesDeep = true;
            if (t !== "shallowWater" || seen[ny * width + nx]) continue;
            seen[ny * width + nx] = 1;
            queue.push([nx, ny]);
          }
        }
        if (!touchesDeep) shallowPonds.push([x, y]);
      }
    }
    expect(shallowPonds).toEqual([]);
    // A pond on the moor and one in the swamp.
    for (const [x, y] of [[637, 1002], [97, 927]]) expect([x, y, terrainAt(TOWN_MAP, x, y)]).toEqual([x, y, "water"]);
  });
});

describe("the mountains north of the town", () => {
  it("have the quarry west of the street and the frozen lake east of it, both within reach of a ball", () => {
    const { width } = TOWN_MAP;
    // A ball is wider than a tile: only count tiles with free tiles around them.
    const tight = (x: number, y: number) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => isBlocked(TOWN_MAP, x + dx, y + dy));
    const reach = reachable(tight);
    const spots = (types: string[]) => TOWN_MAP.markers.filter((m) => types.includes(m.type));
    for (const m of spots(["oreRock", "oreCart", "minerSpawn"])) expect([m.type, m.tileX < 750, reach[m.tileY * width + m.tileX]]).toEqual([m.type, true, 1]);
    for (const m of spots(["iceSpot", "iceSled", "iceSawyerSpawn"])) expect([m.type, m.tileX > 760, reach[m.tileY * width + m.tileX]]).toEqual([m.type, true, 1]);
  });

  it("are rock west of the street, not snowy mountains", () => {
    for (let y = 340; y < 530; y++) for (let x = 0; x < 750; x++) if (terrainAt(TOWN_MAP, x, y) === "snowyMountain") expect([x, y]).toBeNull();
  });
});

describe("the Driftmoor Coast", () => {
  const reach = reachable();
  // Tile columns here count from the west edge of the Driftmoor Coast.
  const canReach = (x: number, y: number) => reach[tileAt(EAST + x, y)] === 1;
  const spawns = spawnsOf("Driftmoor Coast").map((m) => ({ ...m, tileX: m.tileX - EAST, tileY: m.tileY - NORTH }));

  it("can be walked from the town to the cape, the village, the beach of the wreck, the western lamps, the starting zone, the island and the beach", () => {
    for (const [x, y] of [[221, 792], [366, 570], [91, 666], [7, 680], [98, 560], [334, 756], [400, 430], [276, 440]]) {
      expect([x, y, canReach(x, y)]).toEqual([x, y, true]);
    }
  });

  it("has only NPCs, each where players can reach it: weak ones near the town and in the starting zone, stronger ones to the west and on the far beaches", () => {
    expect(spawns.length).toBe(56 + 15);
    for (const m of spawns) {
      const type = NPC_TYPES.find((t) => t.spawnMarker === m.type)!;
      expect(canReach(m.tileX, m.tileY)).toBe(true);
      if (m.tileX < 200 && m.tileY < 567) {
        expect(type.name).toMatch(/^Baby /); // the starting zone (see startingZone.test.ts)
        continue;
      }
      if (type.name.startsWith("Baby ")) expect([m.tileX > 250, m.tileY < 640]).toEqual([true, true]);
      else expect(m.tileX < 255 || m.tileY > 655).toBe(true);
    }
  });

  it("has a fishing village without monsters: nothing on it attacks a player", () => {
    for (const m of spawns) expect(m.tileX > 320 && m.tileX < 372 && m.tileY > 545 && m.tileY < 605).toBe(false);
  });

  it("has the old pirate outpost on the island, with huts and a ship, that can be walked to", () => {
    for (const [x, y] of [[868, 1190], [935, 1190]]) expect([x, y, canReach(x - EAST, y - NORTH), zoneAt("town", tileCenter(x), tileCenter(y))?.name]).toEqual([x, y, true, "Driftmoor Coast"]);
    expect([terrainAt(TOWN_MAP, 849, 1174), terrainAt(TOWN_MAP, 931, 1199)]).toEqual(["house", "ship"]);
  });

  it("keeps the strong NPCs away from the road: the road, the beach to the west and the cape can be walked without aggro", () => {
    const strong = spawns.map((m) => ({ ...m, npc: NPC_TYPES.find((t) => t.spawnMarker === m.type)! })).filter((m) => !m.npc.name.startsWith("Baby "));
    for (const [x, y] of [[319, 490], [338, 535], [330, 560], [323, 575], [322, 595], [326, 610], [326, 622], [312, 650], [272, 662], [232, 666], [190, 678], [222, 694], [214, 720]]) expect([x, y, terrainAt(TOWN_MAP, EAST + x, NORTH + y)]).toEqual([x, y, "ground"]);
    // The road, then over the beach to the west, and onto the cape to the lamps.
    for (const [x, y] of [[319, 490], [338, 535], [330, 560], [323, 575], [322, 595], [326, 610], [326, 622], [312, 650], [272, 662], [232, 666], [190, 678], [150, 674], [120, 668], [91, 664], [50, 662], [20, 662], [5, 680], [222, 694], [214, 720], [240, 726], [242, 740], [224, 755], [225, 775], [221, 792]]) {
      expect([x, y, canReach(x, y)]).toEqual([x, y, true]);
      for (const m of strong) expect(Math.hypot(m.tileX - x, m.tileY - y) * 10).toBeGreaterThan(m.npc.aggroRange);
    }
  });
});

/** Places all along the main path of Eldergrove: the west road, the loop, and the road to the beach. */
const MAIN_PATH = [
  [470, 290], [431, 315], [411, 340], [374, 305], [317, 274], [278, 259], [226, 274], [160, 308], [136, 362], [119, 434],
  [100, 480], [152, 521], [197, 585], [258, 601], [314, 600], [368, 581], [410, 554], [430, 477], [440, 412], [407, 362],
  [426, 689], [389, 640], [390, 586],
];

/** The two passes between Eldergrove and Stonecrown (tiles). */
const ELDERGROVE_PASSES: [number, number][] = [[68, 467], [304, 456]];

/** The places where players can walk into Eldergrove (tiles). */
const ELDERGROVE_WAYS: [number, number][] = [
  [483, 692], // the west road of the town
  [479, 1080], // the beach
  [650, 605], // the narrow passages to the town ...
  [485, 918], // ... and to the Driftmoor Coast
  [477, 1047],
  ...ELDERGROVE_PASSES,
];
const MOUNTAIN_WAYS: [number, number][] = [[755, 401], ...ELDERGROVE_PASSES];

/** What can be reached when a zone (or zones together, with a comma) can only be entered at these places. */
function onlyThrough(zone: string, ways: [number, number][]): Uint8Array {
  const border = borderOf(zone);
  return reachable((x, y) => border[y * TOWN_MAP.width + x] === 1 && !ways.some(([wx, wy]) => Math.hypot(wx - x, wy - y) < 14));
}

describe("Eldergrove", () => {
  const reach = reachable();
  const canReach = (x: number, y: number) => reach[tileAt(x, y)] === 1;

  it("is the forest west of the town and the Driftmoor Coast", () => {
    expect(zoneOf(470, 690)).toBe("Eldergrove"); // the west road
    expect(zoneOf(557, 715)).toBeUndefined(); // the woodcutter's clearing
    expect(zoneOf(470, 1085)).toBe("Eldergrove"); // the beach
    expect(zoneOf(490, 1075)).toBe("Driftmoor Coast");
    expect([zoneOf(560, 609), zoneOf(560, 811)]).toEqual(["Eldergrove", "Driftmoor Coast"]); // its strip towards the town, and the starting zone
  });

  it("can be walked to the ancient tree, the lake and its island, the lumber camp, the ruin, the swamp and the beach", () => {
    for (const [x, y] of [[300, 430], [308, 222], [334, 186], [438, 190], [52, 256], [71, 518], [168, 780], [312, 766], [20, 764]]) {
      expect([x, y, canReach(x, y)]).toEqual([x, y, true]);
    }
  });

  it("has roads and narrow passages to the town and the coast, and passes to Stonecrown: each of them leads in", () => {
    for (const way of ELDERGROVE_WAYS) expect([way, onlyThrough("Eldergrove", [way])[tileAt(300, 430)]]).toEqual([way, 1]); // to the ancient tree
    expect(onlyThrough("Eldergrove", [])[tileAt(300, 430)]).toBe(0);
  }, 20_000);

  it("has no places that are closed off, except its island and the rocks in the sea", () => {
    let closed = 0;
    for (let y = 0; y < 805; y++) for (let x = 0; x < 660; x++) if (zoneOf(x, NORTH + y) === "Eldergrove" && !isBlocked(TOWN_MAP, x, NORTH + y) && !canReach(x, y) && terrainAt(TOWN_MAP, x, NORTH + y) !== "stone") closed++;
    expect(closed).toBe(0);
  });

  const spawns = spawnsOf("Eldergrove").map((m) => ({ ...m, tileY: m.tileY - NORTH }));

  it("has NPCs that players can reach: weak ones in the east, stronger ones in the middle, wolves and ents deep in the west", () => {
    expect(spawns).toHaveLength(59);
    for (const { npc, tileX, tileY } of spawns) {
      expect([tileX, tileY, canReach(tileX, tileY)]).toEqual([tileX, tileY, true]);
      const part = tileX > 390 ? "east" : tileX > 180 ? "middle" : "west";
      expect([npc.name, part]).toEqual([npc.name, npc.name.startsWith("Baby ") ? "east" : ["Wolf", "Ent"].includes(npc.name) ? "west" : "middle"]);
    }
  });

  it("keeps the strong NPCs away from the main path: the whole loop can be walked without aggro", () => {
    const strong = spawns.filter((m) => !m.npc.name.startsWith("Baby "));
    for (const [x, y] of MAIN_PATH) {
      expect([x, y, terrainAt(TOWN_MAP, x, NORTH + y)]).toEqual([x, y, "ground"]);
      for (const m of strong) expect(Math.hypot(m.tileX - x, m.tileY - y) * 10).toBeGreaterThan(m.npc.aggroRange);
    }
  });
});

describe("Stonecrown and Frostpeak", () => {
  // Tile rows here count from the top of the map.
  const reach = reachable();

  const spawns = MOUNTAINS.flatMap(spawnsOf);

  it("are the rocky mountains in the south and the snowy ones in the north", () => {
    const count = (zone: string, terrain: string) => {
      let n = 0;
      for (let y = 0; y < 590; y += 3) for (let x = 0; x < TOWN_MAP.width; x += 3) if (terrainAt(TOWN_MAP, x, y) === terrain && zoneOf(x, y) === zone) n++;
      return n;
    };
    expect(count("Stonecrown", "rock")).toBeGreaterThan(30 * count("Frostpeak", "rock"));
    expect(count("Frostpeak", "snowyMountain")).toBeGreaterThan(30 * count("Stonecrown", "snowyMountain"));
    for (const [x, y] of [[420, 262], [96, 310], [300, 430]]) expect([x, y, zoneOf(x, y)]).toEqual([x, y, "Stonecrown"]); // the lake, the mine, the southern valleys
    for (const [x, y] of [[148, 112], [540, 162], [862, 84], [832, 355]]) expect([x, y, zoneOf(x, y)]).toEqual([x, y, "Frostpeak"]); // the glacier, the fortress, the nest, the branch to the frozen lake
  });

  it("have only their own NPCs, where players can reach them", () => {
    const count = (name: string) => spawns.filter((m) => m.npc.name === name).length;
    expect(MOUNTAIN_NPCS.map((name) => [name, count(name)])).toEqual([
      ["Mountain Goat", 25], ["Harpy", 20], ["Snow Leopard", 17], ["Storm Spirit", 15], ["Mountain Troll", 15], ["Stone Golem", 17], ["Dragon", 1],
    ]);
    expect(spawns).toHaveLength(110);
    for (const m of spawns) expect([m.tileX, m.tileY, reach[m.tileY * TOWN_MAP.width + m.tileX]]).toEqual([m.tileX, m.tileY, 1]);
  });

  it("have safe passes: no NPC has aggro on a player in them", () => {
    for (const [x, y] of [[755, 399], [758, 370], [753, 338], [322, 490], [306, 456], [300, 436], [290, 418], [81, 495], [66, 462], [60, 438], [70, 414]]) {
      expect([x, y, reach[y * TOWN_MAP.width + x]]).toEqual([x, y, 1]);
      for (const m of spawns) expect(Math.hypot(m.tileX - x, m.tileY - y) * 10).toBeGreaterThan(m.npc.aggroRange);
    }
  });

  it("have the weaker NPCs in the low valleys near the north street and the road from Eldergrove", () => {
    for (const m of spawns.filter((s) => [[746, 300], [300, 430]].some(([x, y]) => Math.hypot(s.tileX - x, s.tileY - y) < 100))) {
      expect(["Mountain Goat", "Harpy", "Snow Leopard"]).toContain(m.npc.name);
    }
  });

  it("start in the pass, and do not include the beach", () => {
    expect(zoneAt("town", tileCenter(755), tileCenter(NORTH - 1))?.name).toBe("Stonecrown");
    expect(zoneAt("town", tileCenter(755), tileCenter(NORTH + 1))).toBeNull();
    expect(zoneAt("town", tileCenter(862), tileCenter(84))?.name).toBe("Frostpeak");
    for (let y = 0; y < NORTH + 20; y++) {
      for (let x = 0; x < TOWN_MAP.width; x++) {
        if (terrainAt(TOWN_MAP, x, y) === "sand") expect([x, y, zoneAt("town", tileCenter(x), tileCenter(y))]).toEqual([x, y, null]);
      }
    }
  });

  it("can be walked to the lake, the mine, the glacier, the fortress and the dragon's nest", () => {
    for (const [x, y] of [[420, 262], [96, 310], [52, 309], [148, 112], [540, 162], [862, 84]]) {
      expect([x, y, reach[y * TOWN_MAP.width + x]]).toEqual([x, y, 1]);
    }
  });

  it("have three ways in: the pass north of the town and two passes from Eldergrove", () => {
    const nest = 84 * TOWN_MAP.width + 862;
    for (const way of MOUNTAIN_WAYS) expect([way, onlyThrough(MOUNTAINS.join(), [way])[nest]]).toEqual([way, 1]);
    const closed = onlyThrough(MOUNTAINS.join(), []);
    expect(closed[nest]).toBe(0);
    expect(closed[310 * TOWN_MAP.width + 96]).toBe(0);
    expect(closed[291 * TOWN_MAP.width + 975]).toBe(1); // the beach is not part of it
  }, 20_000);

  it("have no places that are closed off", () => {
    let closed = 0;
    for (let y = 0; y < 590; y++) for (let x = 0; x < TOWN_MAP.width; x++) if (MOUNTAINS.includes(zoneOf(x, y) ?? "") && !isBlocked(TOWN_MAP, x, y) && !reach[y * TOWN_MAP.width + x]) closed++;
    expect(closed).toBe(0);
  }, 20_000);
});
