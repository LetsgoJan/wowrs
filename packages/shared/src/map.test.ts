import { zoneAt } from "./zones";
import { describe, it, expect } from "vitest";
import {
  MAP_LEGEND,
  NPC_TYPES,
  FAR_NPC_TYPES,
  MOUNTAIN_NPCS,
  TILE_SIZE,
  FRELYORD_MAP,
  TOWN_MAP,
  MAPS,
  MAP_IDS,
  isInterior,
  STARTER_MAP,
  BLOCKING_TERRAINS,
  otherMap,
  isMapId,
  decodeRle,
  isValidMapCode,
  encodeRle,
  isBlocked,
  parseMap,
  playerSpawnPoint,
  terrainAt,
  tileCenter,
  worldSize,
  walledTiles,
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
      hotFloor: "#3b0511",
      superHotFloor: "#840823",
      inactiveVolcano: "#1f090e",
      activeVolcano: "#843c26",
      lava: "#f17611",
      snowyMountain: "#818181",
      snow: "#ffffff",
      snowyGround: "#e0e0e0",
      sand: "#fffb00",
      dune: "#d9b85c",
      shingle: "#a39c92",
      chalkCliff: "#f4f0e4",
      heath: "#96628f",
      bog: "#3a2d22",
      mudflat: "#85745e",
      saltMarsh: "#8b8f5a",
      grainField: "#e2ba50",
      birchWood: "#7d7a3a",
      pineWood: "#1c4a3f",
      ancientWood: "#2d3b12",
      charredWood: "#1a1614",
      moss: "#6b7430",
      fernField: "#2f7d52",
      ashGround: "#8e8882",
      swampWood: "#35483f",
      reedBed: "#a3a03c",
      duckweed: "#7ea24a",
      thornScrub: "#5e6a2a",
      tallGrass: "#b3a14e",
      drySteppe: "#c9ac74",
      flowerMeadow: "#8fb04a",
      basaltColumns: "#6f6d75",
      cinderField: "#574b47",
      sulfurGround: "#c4b13c",
      lavaCrust: "#2b2b36",
      obsidianField: "#4b3f78",
      tundra: "#9c8466",
      snowyPineWood: "#5b8a80",
      icefall: "#5a9fc4",
      screeSlope: "#b8a68e",
      mountainMeadow: "#86a860",
      layeredRock: "#7a5c48",
      masonry: "#5f5d62",
      flagstones: "#8a867c",
      ploughedField: "#5c4028",
      shallowWater: "#4cc8b5",
      house: "#a0522d",
      woodenWall: "#5d3a1a",
      gate: "#8a5a2b",
      pier: "#c19a6b",
      ship: "#6b4226",
      door: "#7b3f00",
      frozenLake: "#a5f2f3",
      floorboards: "#a47448",
      innerWall: "#4a4744",
      innerDoor: "#6b3a12",
      furniture: "#6a4a2e",
      natureAltar: "#d900ff",
      airAltar: "#991fb1",
      lavaAltar: "#bb2cb6",
      fireAltar: "#bd5dbe",
      iceAltar: "#d063d4",
      waterAltar: "#bc18e5",
      earthAltar: "#9513d9",
      goblinSpawn: "#564714",
      frogSpawn: "#bff4b3",
      entSpawn: "#acd4a2",
      crowSpawn: "#bca3c1",
      wolfSpawn: "#982d92",
      gollumSpawn: "#5f2f69",
      lavaGollumSpawn: "#921893",
      babyGiantSpawn: "#b880ce",
      giantSpawn: "#4c0c63",
      snowFoxSpawn: "#c8e6f0",
      frostWraithSpawn: "#9ec9ff",
      yetiSpawn: "#6a8fa8",
      mammothSpawn: "#5c4a3d",
      crabSpawn: "#ac2bb8",
      turtleSpawn: "#a318b0",
      waterSpiritSpawn: "#af38cc",
      seaLionSpawn: "#a91ecc",
      sharkSpawn: "#b012d7",
      mosquitoSpawn: "#8a1dc2",
      leechSpawn: "#9e43cc",
      swampToadSpawn: "#a325e4",
      bogTrollSpawn: "#b348eb",
      hydraSpawn: "#7e14b4",
      fireSpitter: "#f1e311",
      playerSpawn: "#e879d6",
      wizardSpawn: "#6a1b9a",
      newcomerSpawn: "#d65fc4",
      newcomerWizardSpawn: "#7b2fb0",
      choppableTree: "#2e7d32",
      oreRock: "#8c6239",
      iceSpot: "#66d9ff",
      furnace: "#ff5a00",
      fireplace: "#ff9a3c",
      brewingKettle: "#b87333",
      fishBasket: "#c8a165",
      woodpile: "#8b5a2b",
      oreCart: "#707070",
      oreCrate: "#9c7a54",
      barRack: "#556b7d",
      meatBarrel: "#a0413c",
      servingTable: "#d2b48c",
      iceSled: "#b0e0ff",
      maltSacks: "#e6c98a",
      aleCart: "#7a4b2a",
      fisherSpawn: "#f5a3c7",
      woodcutterSpawn: "#f7b2d0",
      minerSpawn: "#e89ac0",
      smithSpawn: "#f0a0b8",
      cookSpawn: "#fbc0d8",
      iceSawyerSpawn: "#e6a8d8",
      brewerSpawn: "#f2b8c8",
      babyGoblinSpawn: "#66561a",
      babyCrowSpawn: "#c9b3cd",
      babySnowFoxSpawn: "#d6eef6",
      babyCrabSpawn: "#b83fc4",
      babyMosquitoSpawn: "#9a32cf",
      ancientTree: "#1e5b2a",
      mountainGoatSpawn: "#cdb89a",
      harpySpawn: "#a04a7d",
      snowLeopardSpawn: "#8fa3c4",
      stormSpiritSpawn: "#5a4fd0",
      mountainTrollSpawn: "#3f7052",
      stoneGolemSpawn: "#93877a",
      dragonSpawn: "#c1121f",
      fireImpSpawn: "#ff7043",
      fireElementalSpawn: "#ff3d00",
      magmaGolemSpawn: "#bf360c",
      elderEntSpawn: "#33691e",
      graniteGolemSpawn: "#9e9e9e",
      highLamp: "#8f6910",
      lowLamp: "#c49832",
      salamanderSpawn: "#104081",
      lavaSerpentSpawn: "#3587b6",
      caveBearSpawn: "#5aceeb",
      direBoarSpawn: "#7f61a8",
      frostArcherSpawn: "#a4a8dd",
      marshCrocodileSpawn: "#c9ef9a",
      griffinSpawn: "#2682cf",
      hellhoundSpawn: "#4bc98c",
      obsidianKnightSpawn: "#705cc1",
      basiliskSpawn: "#95a3f6",
      giantSpiderSpawn: "#baeab3",
      iceGolemSpawn: "#177de8",
      sirenSpawn: "#3cc4a5",
      djinnSpawn: "#6157da",
      phoenixSpawn: "#869e97",
      emberWyrmSpawn: "#abe5cc",
      burrowerSpawn: "#d07889",
      forestGuardianSpawn: "#2dbfbe",
      sabertoothSpawn: "#5252f3",
      seaSerpentSpawn: "#7799b0",
      thunderbirdSpawn: "#9ce0e5",
      infernoTitanSpawn: "#c173a2",
      volcanoColossusSpawn: "#1ebad7",
      mountainKingSpawn: "#434d94",
      wyvernSpawn: "#6894c9",
      frostGiantSpawn: "#8ddb86",
      krakenSpawn: "#b26ebb",
      tempestLordSpawn: "#d7b5f0",
    });
  });

  it("has unique, valid codes and unique colors", () => {
    const codes = MAP_LEGEND.map((l) => l.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const c of codes) expect(isValidMapCode(c), c).toBe(true);
    const colors = MAP_LEGEND.map((l) => l.color.toLowerCase());
    expect(new Set(colors).size).toBe(colors.length);
  });

  it("accepts any single Unicode character as a code, except digits, quotes, backslashes, whitespace and control characters", () => {
    for (const c of ["g", "%", "α", "Ä", "ж", "★"]) expect(isValidMapCode(c), c).toBe(true);
    for (const c of ["7", '"', "'", "`", "\\", " ", "\n", "\u2028", "😀", "", "ab"]) expect(isValidMapCode(c), JSON.stringify(c)).toBe(false);
  });
});

describe("run-length encoding", () => {
  it("round-trips", () => {
    const codes = "wwwwwggrwwwwwwwwwwwwP";
    expect(encodeRle(codes)).toBe("w5g2rw12P");
    expect(decodeRle(encodeRle(codes))).toBe(codes);
    expect(decodeRle("")).toBe("");
  });

  it("round-trips Unicode codes, also in a parsed map", () => {
    const codes = "ggααααβgggP";
    expect(encodeRle(codes)).toBe("g2α4βg3P");
    expect(decodeRle(encodeRle(codes))).toBe(codes);
    const map = parseMap(codes.length, 1, decodeRle(encodeRle(codes)));
    expect(map.markers.map((m) => [m.type, m.tileX])).toEqual([
      ["fisherSpawn", 2], ["fisherSpawn", 3], ["fisherSpawn", 4], ["fisherSpawn", 5], ["woodcutterSpawn", 6], ["playerSpawn", 10],
    ]);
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
    expect(() => parseMap(2, 2, "gggP?")).toThrow();
    expect(() => parseMap(2, 1, "g`")).toThrow(/unknown/);
    expect(() => mapFromRows(["gg"])).toThrow(/player spawn/);
    expect(() => mapFromRows(["PP"])).toThrow(/player spawn/);
  });
});

describe("map geometry", () => {
  it("blocks water, rock, forest, the volcanoes, lava and snowy mountains, nothing else and nothing outside the map", () => {
    const map = mapFromRows(["wrfvVLmgsdlahHnobcP"]);
    expect([...Array(19).keys()].map((x) => isBlocked(map, x, 0))).toEqual([
      true, true, true, true, true, true, true, false, false, false, false, false, false, false, false, false, false, false, false,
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

describe("FRELYORD_MAP", () => {
  const count = (type: string) => FRELYORD_MAP.markers.filter((m) => m.type === type).length;

  it("is generated from docs/frelyord.png: 800 x 800 tiles", () => {
    expect(FRELYORD_MAP.width).toBe(800);
    expect(FRELYORD_MAP.height).toBe(800);
  });

  it("has a spawn marker for every NPC type, except the baby NPCs and those that only live around the town", () => {
    const elsewhere = (name: string) => (name.startsWith("Baby ") && name !== "Baby Giant") || MOUNTAIN_NPCS.includes(name) || FAR_NPC_TYPES.some((t) => t.name === name);
    for (const t of NPC_TYPES) expect([t.name, count(t.spawnMarker) > 0]).toEqual([t.name, !elsewhere(t.name)]);
  });

  it("does not put the player spawn on blocking terrain", () => {
    const spawn = FRELYORD_MAP.markers.find((m) => m.type === "playerSpawn")!;
    expect(isBlocked(FRELYORD_MAP, spawn.tileX, spawn.tileY)).toBe(false);
  });
});

describe("the maps of the game", () => {
  it("every map has exactly one player spawn, and one wizard spawn except the insides of houses", () => {
    for (const id of MAP_IDS) {
      const count = (type: string) => MAPS[id].markers.filter((m) => m.type === type).length;
      expect([id, count("playerSpawn"), count("wizardSpawn")]).toEqual([id, 1, isInterior(id) ? 0 : 1]);
    }
  });

  it("the map of the starter town is 1960 x 1250 tiles, with houses, a wooden wall, a pier and ships", () => {
    expect([TOWN_MAP.width, TOWN_MAP.height]).toEqual([1960, 1250]);
    for (const t of ["house", "woodenWall", "pier", "ship"] as const) expect(TOWN_MAP.terrain).toContain(t);
    expect(STARTER_MAP).toBe("town");
  });

  it("the starter town has a few baby NPCs around it, on their own terrain, but none inside the wall or near a job", () => {
    // Without the zones around it (see zones.test.ts).
    const hostile = TOWN_MAP.markers.filter((m) => !zoneAt("town", tileCenter(m.tileX), tileCenter(m.tileY)) && NPC_TYPES.some((t) => t.spawnMarker === m.type));
    const count = (type: string) => hostile.filter((m) => m.type === type).length;
    expect(["babyGoblinSpawn", "babyCrowSpawn", "babyMosquitoSpawn", "babyCrabSpawn", "babySnowFoxSpawn"].map(count)).toEqual([2, 3, 5, 0, 2]);
    expect(hostile).toHaveLength(12);
    const floor = { babyGoblinSpawn: "grass", babyCrowSpawn: "grass", babyMosquitoSpawn: "grass", babyCrabSpawn: "sand", babySnowFoxSpawn: "snowyGround" } as Record<string, string>;
    for (const m of hostile) expect([m.type, TOWN_MAP.terrain[m.tileY * TOWN_MAP.width + m.tileX].replace("lightGrass", "grass")]).toEqual([m.type, floor[m.type]]);
    // Inside the wall: a wall tile in all four diagonal directions (straight lines run out through the gates).
    const isWall = (x: number, y: number) => TOWN_MAP.terrain[y * TOWN_MAP.width + x] === "woodenWall";
    const wallTowards = (x: number, y: number, dx: number, dy: number) => {
      for (let i = 1; x + dx * i >= 0 && y + dy * i >= 0 && x + dx * i < TOWN_MAP.width && y + dy * i < TOWN_MAP.height; i++) if (isWall(x + dx * i, y + dy * i)) return true;
      return false;
    };
    const directions = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
    for (const m of hostile) expect([m.type, m.tileX, m.tileY, directions.every(([dx, dy]) => wallTowards(m.tileX, m.tileY, dx, dy))]).toEqual([m.type, m.tileX, m.tileY, false]);
    // The test sees the player spawn as inside.
    const spawn = TOWN_MAP.markers.find((m) => m.type === "playerSpawn")!;
    expect(directions.every(([dx, dy]) => wallTowards(spawn.tileX, spawn.tileY, dx, dy))).toBe(true);
    // Far enough from every work spot, job object and job NPC that their aggro does not reach a job.
    const others = TOWN_MAP.markers.filter((m) => !hostile.includes(m));
    for (const m of hostile) {
      const nearest = Math.min(...others.map((o) => Math.hypot(o.tileX - m.tileX, o.tileY - m.tileY)));
      expect(nearest).toBeGreaterThanOrEqual(22);
    }
  });

  it("the starter town has mountains with a quarry, a frozen lake and the work spots of the jobs", () => {
    for (const t of ["rock", "snowyMountain", "stone", "frozenLake", "snowyGround"] as const) expect(TOWN_MAP.terrain).toContain(t);
    const count = (type: string) => TOWN_MAP.markers.filter((m) => m.type === type).length;
    // The furnace and the fireplace are inside the smithy and the kitchen (see interiors.test.ts).
    expect(["choppableTree", "oreRock", "iceSpot", "furnace", "fireplace", "brewingKettle"].map(count)).toEqual([60, 24, 4, 0, 0, 1]);
    // Ore rocks lie on the stone of the quarry, ice spots on the frozen lake.
    for (const m of TOWN_MAP.markers.filter((m) => m.type === "oreRock")) expect(TOWN_MAP.terrain[m.tileY * TOWN_MAP.width + m.tileX]).toBe("stone");
    for (const m of TOWN_MAP.markers.filter((m) => m.type === "iceSpot")) expect(TOWN_MAP.terrain[m.tileY * TOWN_MAP.width + m.tileX]).toBe("frozenLake");
    expect(BLOCKING_TERRAINS.has("frozenLake")).toBe(false);
  });

  it("the wall of the starter town has 4 gates and closes the town; players walk through the gates", () => {
    const walled = walledTiles(TOWN_MAP)!;
    expect(walled).not.toBeNull();
    const spawn = TOWN_MAP.markers.find((m) => m.type === "playerSpawn")!;
    expect(walled[spawn.tileY * TOWN_MAP.width + spawn.tileX]).toBe(1);
    expect(walled[0]).toBe(0);
    // 4 gates: groups of gate tiles.
    const seen = new Set<number>();
    let gates = 0;
    TOWN_MAP.terrain.forEach((t, i) => {
      if (t !== "gate" || seen.has(i)) return;
      gates++;
      const stack = [i];
      seen.add(i);
      while (stack.length) {
        const j = stack.pop()!;
        for (const n of [j - 1, j + 1, j - TOWN_MAP.width, j + TOWN_MAP.width]) {
          if (TOWN_MAP.terrain[n] === "gate" && !seen.has(n)) (seen.add(n), stack.push(n));
        }
      }
    });
    expect(gates).toBe(4);
    expect(BLOCKING_TERRAINS.has("gate")).toBe(false);
    expect(walledTiles(FRELYORD_MAP)).toBeNull();
  });

  it("houses, the wooden wall and ships block; the pier does not", () => {
    for (const t of ["house", "woodenWall", "ship", "door"] as const) expect(BLOCKING_TERRAINS.has(t)).toBe(true);
    expect(BLOCKING_TERRAINS.has("pier")).toBe(false);
  });

  it("teleporting goes to the other map", () => {
    expect(otherMap("frelyord")).toBe("town");
    expect(otherMap("town")).toBe("frelyord");
    expect(isMapId("town")).toBe(true);
    expect(isMapId("moon")).toBe(false);
  });
});
