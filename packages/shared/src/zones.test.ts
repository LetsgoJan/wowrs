import { describe, it, expect } from "vitest";
import { isBlocked, terrainAt, tileCenter } from "./map";
import { MAPS, TOWN_MAP } from "./maps";
import { FAR_NPC_TYPES, NPC_TYPES, isBabyNpc } from "./npcs";
import { TOWN_NAME, ZONES, insideOutline, placeNameAt, zoneAt } from "./zones";

const { width, height, markers } = TOWN_MAP;
const spawn = markers.find((m) => m.type === "playerSpawn")!;

/** Per corner between four tiles whether a ball, that is 2 tiles wide, can get there from the player spawn. */
const corners = (() => {
  const fits = (x: number, y: number) => x >= 0 && y >= 0 && x < width - 1 && y < height - 1 && !isBlocked(TOWN_MAP, x, y) && !isBlocked(TOWN_MAP, x + 1, y) && !isBlocked(TOWN_MAP, x, y + 1) && !isBlocked(TOWN_MAP, x + 1, y + 1);
  const seen = new Uint8Array(width * height);
  const todo = [spawn.tileY * width + spawn.tileX];
  while (todo.length > 0) {
    const i = todo.pop()!;
    if (seen[i] || !fits(i % width, Math.floor(i / width))) continue;
    seen[i] = 1;
    todo.push(i + 1, i - 1, i + width, i - width);
  }
  return seen;
})();
/** Can a player get to this tile? */
const reached = (x: number, y: number) => [[0, 0], [-1, 0], [0, -1], [-1, -1]].some(([dx, dy]) => corners[(y + dy) * width + x + dx] === 1);

/** The name of the zone a tile is in, or undefined. */
const zoneOf = (tileX: number, tileY: number) => zoneAt("town", tileCenter(tileX), tileCenter(tileY))?.name;

/** The spawns of the NPCs of the map of the town, with their NPC and their zone. */
const spawns = markers.flatMap((m) => NPC_TYPES.filter((t) => t.spawnMarker === m.type).map((npc) => ({ ...m, npc, zone: zoneOf(m.tileX, m.tileY) })));
const kindsIn = (zone: string) => [...new Set(spawns.filter((m) => m.zone === zone).map((m) => m.npc.name))].sort();

const TOWN_ZONES = [...new Set(ZONES.filter((z) => z.mapId === "town").map((z) => z.name))];

describe("zones", () => {
  it("lie on their map and do not overlap", () => {
    for (const z of ZONES) {
      for (const [x, y] of z.outline) expect([x, y, x >= 0 && x <= MAPS[z.mapId].width && y >= 0 && y <= MAPS[z.mapId].height]).toEqual([x, y, true]);
    }
    let overlap = 0;
    for (let y = 0; y < height; y += 3) {
      for (let x = 0; x < width; x += 3) if (ZONES.filter((z) => z.mapId === "town" && insideOutline(z.outline, x + 0.5, y + 0.5)).length > 1) overlap++;
    }
    expect(overlap).toBe(0);
  });

  it("leave only the land of the town without a zone: no gaps between them", () => {
    for (let y = 0; y < height; y += 5) {
      for (let x = 0; x < width; x += 5) if (!zoneOf(x, y)) expect([x, y, x > 1240 && x < 1730 && y > 370 && y < 820]).toEqual([x, y, true]);
    }
  });

  it("are the lands around the town, each at its place", () => {
    const places: [string, number, number][] = [
      ["Driftmoor Coast", 1830, 970], ["Driftmoor Coast", 1570, 880], ["Driftmoor Coast", 1928, 457], ["Rocky Shore", 1530, 985], ["Rocky Shore", 1700, 1105],
      ["Eldergrove", 842, 824], ["Eldergrove", 1290, 770], ["Eldergrove", 560, 900], ["Delta Marsh", 985, 1085], ["The Great Plain", 250, 800],
      ["Stonecrown", 860, 455], ["Stonecrown", 1713, 381], ["Stonecrown", 1380, 237], ["Frostpeak", 1125, 112], ["Frostpeak", 1842, 84], ["Fire Lands", 590, 350], ["Fire Lands", 360, 486], ["Lava Lands", 525, 232],
    ];
    for (const [name, x, y] of places) expect([x, y, zoneOf(x, y)]).toEqual([x, y, name]);
    expect(new Set(places.map(([name]) => name))).toEqual(new Set(TOWN_ZONES));
  });

  it("outside the zones the map of the town is the town, Driftmoor; Frelyord has no name outside zones", () => {
    expect(placeNameAt("town", tileCenter(1449), tileCenter(613))).toBe(TOWN_NAME); // the square
    expect(TOWN_NAME).toBe("Driftmoor");
    for (const [x, y] of [[1440, 440], [1570, 430], [1640, 700], [1345, 612]]) expect([x, y, zoneOf(x, y)]).toEqual([x, y, undefined]); // the quarry, the frozen lake, the woodcutter, the fishing pier
    expect(placeNameAt("town", tileCenter(1830), tileCenter(970))).toBe("Driftmoor Coast");
    expect(placeNameAt("frelyord", tileCenter(100), tileCenter(100))).toBeNull();
    expect(zoneAt("frelyord", tileCenter(1830), tileCenter(970))).toBeNull();
  });
});

describe("the town map", () => {
  it("has room for a ball on the way to every NPC, job and place: no passage is narrower than a ball", () => {
    for (const m of markers.filter((m) => !isBlocked(TOWN_MAP, m.tileX, m.tileY))) expect([m.type, m.tileX, m.tileY, reached(m.tileX, m.tileY)]).toEqual([m.type, m.tileX, m.tileY, true]);
    // Next to the ancient tree, the lumber camp, the ruin, the way out of the starting zone, the lamps on the cape, the beach of the wreck, the mine, the
    // glacier, the fortress, the outpost, the net mender, both islands, the altar behind the volcanoes and the gate of the city.
    for (const [x, y] of [[842, 810], [560, 900], [1032, 660], [1568, 960], [1691, 1192], [1561, 1066], [1032, 309], [1128, 112], [1520, 162], [1848, 1190], [100, 1010], [500, 1165], [160, 1160], [425, 26], [970, 34]]) {
      expect([x, y, reached(x, y)]).toEqual([x, y, true]);
    }
  });

  it("has no way past the closed gate of the city in the north", () => {
    for (let x = 900; x < 1040; x++) for (let y = 0; y < 14; y++) expect([x, y, corners[y * width + x]]).toEqual([x, y, 0]);
  });

  it("has no big places that are closed off", () => {
    const seen = new Uint8Array(width * height);
    for (let i = 0; i < seen.length; i++) {
      const open = (j: number) => !seen[j] && !isBlocked(TOWN_MAP, j % width, Math.floor(j / width));
      if (!open(i)) continue;
      const place = [i];
      seen[i] = 1;
      let canCome = false;
      for (let k = 0; k < place.length; k++) {
        const j = place[k];
        const x = j % width;
        if (corners[j]) canCome = true;
        for (const n of [x > 0 ? j - 1 : -1, x < width - 1 ? j + 1 : -1, j - width, j + width]) if (n >= 0 && n < seen.length && open(n)) (seen[n] = 1), place.push(n);
      }
      const [x, y] = [i % width, Math.floor(i / width)];
      // The city behind its gate and the rocks and sandbanks in the sea are only there to look at, and the arena has its own way in.
      if (!canCome && y > 14 && y < 1040 && place.length > 700 && terrainAt(TOWN_MAP, x, y) !== "sand" && terrainAt(TOWN_MAP, x, y) !== "shallowWater") expect([x, y, terrainAt(TOWN_MAP, x, y), place.length]).toBe("not closed off");
    }
  });
});

describe("the river", () => {
  it("runs from the glacier past the mountain lake and through the forest lake to the sea, with four bridges", () => {
    const wet = (x: number, y: number) => ["water", "shallowWater", "pier"].includes(terrainAt(TOWN_MAP, x, y) ?? "");
    const seen = new Uint8Array(width * height);
    const queue = [[1380, 236]];
    while (queue.length > 0) {
      const [x, y] = queue.pop()!;
      if (x < 0 || y < 0 || x >= width || y >= height || seen[y * width + x] || !wet(x, y)) continue;
      seen[y * width + x] = 1;
      queue.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }
    expect([seen[158 * width + 1240], seen[590 * width + 1285], seen[1240 * width + 1000]]).toEqual([1, 1, 1]);
    for (const [x, y] of [[1282, 166], [1376, 338], [1256, 653], [1132, 900]]) expect([x, y, terrainAt(TOWN_MAP, x, y), reached(x, y), zoneOf(x, y) !== undefined]).toEqual([x, y, "pier", true, true]);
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
    // A pond in the starting zone and one on the moor.
    for (const [x, y] of [[1528, 868], [1740, 1025]]) expect([x, y, terrainAt(TOWN_MAP, x, y)]).toEqual([x, y, "water"]);
  });
});

describe("the jobs around the town", () => {
  it("are the quarry north of the town and the frozen lake next to it, within reach of a ball", () => {
    const spots = (types: string[]) => markers.filter((m) => types.includes(m.type));
    for (const m of spots(["oreRock", "oreCart", "minerSpawn"])) expect([m.type, m.tileX < 1480, zoneOf(m.tileX, m.tileY)]).toEqual([m.type, true, undefined]);
    for (const m of spots(["iceSpot", "iceSled", "iceSawyerSpawn"])) expect([m.type, m.tileX > 1500, zoneOf(m.tileX, m.tileY)]).toEqual([m.type, true, undefined]);
  });
});

describe("the creatures of the lands around the town", () => {
  it("can all be reached, and every kind of the far lands lives there", () => {
    for (const m of spawns) expect([m.npc.name, m.tileX, m.tileY, reached(m.tileX, m.tileY)]).toEqual([m.npc.name, m.tileX, m.tileY, true]);
    const names = new Set(spawns.map((m) => m.npc.name));
    for (const t of FAR_NPC_TYPES) expect([t.name, names.has(t.name)]).toEqual([t.name, true]);
  });

  it("are weak around the town and in the starting zone", () => {
    for (const m of spawns) if (!m.zone) expect([m.npc.name, m.tileX, m.tileY, isBabyNpc(m.npc.name)]).toEqual([m.npc.name, m.tileX, m.tileY, true]);
    for (const m of spawns) if (m.tileX > 1470 && m.tileX < 1660 && m.tileY > 795 && m.tileY < 965) expect([m.npc.name, isBabyNpc(m.npc.name)]).toEqual([m.npc.name, true]);
  });

  it("belong to their land", () => {
    const fire = ["Dragon", "Ember Wyrm", "Fire Elemental", "Fire Imp", "Hellhound", "Inferno Titan", "Lava Gollum", "Lava Serpent", "Magma Golem", "Obsidian Knight", "Phoenix", "Salamander", "Volcano Colossus"];
    for (const zone of ["Fire Lands", "Lava Lands"]) for (const kind of kindsIn(zone)) expect([zone, fire.includes(kind)]).toEqual([zone, true]);
    expect(kindsIn("Delta Marsh")).toEqual(["Bog Troll", "Frog", "Hydra", "Kraken", "Leech", "Marsh Crocodile", "Mosquito", "Swamp Toad"]);
    expect(kindsIn("Fire Lands")).toContain("Dragon");
    expect(kindsIn("Frostpeak")).not.toContain("Dragon");
    for (const zone of TOWN_ZONES) expect([zone, spawns.filter((m) => m.zone === zone).length > 15]).toEqual([zone, true]);
  });

  it("has only one of each of the strongest", () => {
    for (const t of FAR_NPC_TYPES.filter((t) => t.stats.level! >= 79)) expect([t.name, spawns.filter((m) => m.npc === t).length]).toEqual([t.name, 1]);
  });

  it("leave the people, the villages and the road of the coast and the pass alone: nothing has aggro there", () => {
    const strong = spawns.filter((m) => !isBabyNpc(m.npc.name));
    const safe = [
      [1830, 970], [1800, 455], [1690, 840], [100, 1010], [985, 1085], [250, 800], [1235, 1030], [750, 985], // the villages, the inn and the huts
      [1789, 890], [1808, 935], [1793, 975], [1796, 1010], [1782, 1050], [1742, 1062], [1702, 1066], [1620, 1074], [1561, 1064], [1520, 1062], [1490, 1062], [1691, 1192], // the coast road, the beach and the cape
      [970, 40], [998, 215], [920, 320], [950, 412], [1006, 500], // the pass
    ];
    for (const [x, y] of safe) {
      for (const m of strong) expect([x, y, m.npc.name, Math.hypot(m.tileX - x, m.tileY - y) * 10 > m.npc.aggroRange]).toEqual([x, y, m.npc.name, true]);
    }
  });
});
