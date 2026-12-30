import { describe, expect, it } from "vitest";
import { CREW_INFO, CREW_JOBS, ALDOUS_CAPE_SPOT, FRELYORD_MAP, emptyExplored, explore, TILE_SIZE, TOWN_MAP, parseMap, playerSpawnPoint, worldSize, zoneAt } from "@prymoris/shared";
import { BANK_HOUSE, KITCHEN, SMITHY } from "@prymoris/shared";
import { CELL, LANDS, exploredAt, entDots, frelyordText, landAt, mapNames, mapPoint, mapSymbols, pinPoint, playerDots, questMarks, roughMap, tabFor, whereText } from "./worldMap";

const rough = roughMap(TOWN_MAP);

describe("the pin", () => {
  it("is at the same part of the map as the player is of the world", () => {
    const { width, height } = worldSize(TOWN_MAP);
    expect(mapPoint(TOWN_MAP, 0, 0)).toEqual({ x: 0, y: 0 });
    expect(mapPoint(TOWN_MAP, width, height)).toEqual({ x: 1, y: 1 });
    expect(mapPoint(TOWN_MAP, width / 4, height / 2)).toEqual({ x: 0.25, y: 0.5 });
  });

  it("stays on the map", () => {
    expect(mapPoint(TOWN_MAP, -50, 1e9)).toEqual({ x: 0, y: 1 });
  });

  it("is only there for a player on the map of the town", () => {
    const spawn = playerSpawnPoint(TOWN_MAP);
    expect(pinPoint({ mapId: "town", ...spawn })).toEqual(mapPoint(TOWN_MAP, spawn.x, spawn.y));
    expect(pinPoint({ mapId: "frelyord", ...playerSpawnPoint(FRELYORD_MAP) })).toBeNull();
    // Inside a house: at its door.
    expect(pinPoint({ mapId: "smithy", x: 50, y: 50 })).toEqual(mapPoint(TOWN_MAP, SMITHY.outside.x, SMITHY.outside.y));
    expect(pinPoint({ mapId: "kitchen", x: 50, y: 50 })).toEqual(mapPoint(TOWN_MAP, KITCHEN.outside.x, KITCHEN.outside.y));
    expect(pinPoint({ mapId: "bank", x: 50, y: 50 })).toEqual(mapPoint(TOWN_MAP, BANK_HOUSE.outside.x, BANK_HOUSE.outside.y));
    expect(pinPoint(null)).toBeNull();
  });

  it("comes with a line that tells where the player is", () => {
    expect(whereText({ mapId: "town", ...playerSpawnPoint(TOWN_MAP) })).toBe("You are here: Driftmoor");
    expect(whereText({ mapId: "town", x: 842 * TILE_SIZE, y: 824 * TILE_SIZE })).toBe("You are here: Eldergrove");
    expect(whereText({ mapId: "frelyord", x: 0, y: 0 })).toMatch(/Frelyord/);
    expect(whereText(null)).toMatch(/Join the game/);
  });
});

describe("the quest marks", () => {
  it("show where a quest begins, until the player has that quest", () => {
    expect(questMarks([])).toEqual([{ id: "fortyPaces", at: mapPoint(TOWN_MAP, ALDOUS_CAPE_SPOT.x, ALDOUS_CAPE_SPOT.y) }]);
    expect(questMarks([{ id: "fortyPaces" }])).toEqual([]);
  });

  it("stand on land", () => {
    for (const { at } of questMarks([])) expect(["sea", "shallow"]).not.toContain(landAt(rough, at.x * TOWN_MAP.width, at.y * TOWN_MAP.height));
  });
});

describe("the rough map", () => {
  it("swallows a single tile in other land", () => {
    const codes = [..."f".repeat(400)];
    codes[210] = "a";
    codes[0] = "P";
    const small = roughMap(parseMap(20, 20, codes.join("")));
    for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) expect(landAt(small, x, y)).toBe("forest");
  });

  it("shows the world as it is", () => {
    expect(landAt(rough, 1945, 700)).toBe("sea");
    expect(landAt(rough, 1449, 612)).toBe("stone"); // the square
    expect(landAt(rough, 1432, 419)).toBe("stone"); // the quarry
    expect(landAt(rough, 1572, 429)).toBe("ice"); // the frozen lake
    expect(landAt(rough, 1130, 110)).toBe("ice"); // the glacier
    expect(landAt(rough, 700, 900)).toBe("forest");
    expect(landAt(rough, 1590, 730)).toBe("grass"); // the woodcutter's clearing
    expect(landAt(rough, -1, 5)).toBeNull();
  });

  it("keeps the roads", () => {
    expect(landAt(rough, 1448, 566)).toBe("road");
    expect(landAt(rough, 1735, 680)).toBe("road");
  });

  it("does not give away the dragon's nest, the outpost and the wreck", () => {
    const around = (x: number, y: number, r: number) => {
      const lands = new Set<string | null>();
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) lands.add(landAt(rough, x + dx, y + dy));
      return lands;
    };
    expect([...around(360, 486, 26)]).toEqual(["ash"]);
    expect(around(1568, 960, 6)).toContain("road"); // the way out of the starting zone
    for (const built of ["house", "pier", "road", "stone"]) {
      expect(around(1848, 1190, 45)).not.toContain(built);
      expect(around(1572, 1070, 15)).not.toContain(built === "road" || built === "stone" ? "none" : built);
    }
  });
});

describe("what is drawn on the map", () => {
  const names = mapNames();

  it("names the town, its zones and the places of the jobs outside the town", () => {
    expect(names.map((n) => n.text).sort()).toEqual([
      "Delta Marsh", "Driftmoor", "Driftmoor Coast", "Eldergrove", "Fire Lands", "Frostpeak", "Frozen lake", "Lava Lands", "Quarry", "Rocky Shore", "Stonecrown", "The Great Plain", "Woodcutter",
      ...CREW_JOBS.map((job) => CREW_INFO[job].name),
    ].sort());
  });

  it("writes the name of a zone in that zone", () => {
    for (const { text, x, y, size } of names) {
      if (size === "land") expect(zoneAt("town", x * TILE_SIZE, y * TILE_SIZE)?.name ?? "Driftmoor").toBe(text);
    }
  });

  it("puts symbols on their own land, always the same", () => {
    const symbols = mapSymbols(rough, names);
    const on = { tree: ["forest", "birch", "pines", "oldWood", "swamp", "scrub", "whitePines"], mountain: ["rock", "crag"], snowyMountain: ["snow"], wave: ["sea"] };
    for (const kind of Object.keys(on)) expect(symbols.filter((s) => s.kind === kind).length).toBeGreaterThan(5);
    for (const s of symbols) expect(on[s.kind]).toContain(landAt(rough, s.x, s.y));
    expect(mapSymbols(rough, names)).toEqual(symbols);
  });
});

describe("other players on the map", () => {
  const reply = {
    type: "mapPlayers" as const,
    players: [
      { name: "Bob", x: 7000, y: 7000, friend: true },
      { name: "Dave", x: 100, y: 200, friend: false },
    ],
    frelyord: [{ name: "Ann", x: 4000, y: 4000, friend: true }, { name: "Carl", x: 10, y: 10, friend: false }],
    explored: "",
  };

  it("are dots at their place, friends marked as friends", () => {
    expect(playerDots(reply)).toEqual([
      { name: "Bob", at: mapPoint(TOWN_MAP, 7000, 7000), friend: true },
      { name: "Dave", at: mapPoint(TOWN_MAP, 100, 200), friend: false },
    ]);
    expect(playerDots(null)).toEqual([]);
  });

  it("the Ancient Ents, when the server sends them, are on the map of the town only", () => {
    const ents = [{ x: 100, y: 200 }];
    expect(entDots({ ...reply, ents })).toEqual([mapPoint(TOWN_MAP, 100, 200)]);
    expect(entDots({ ...reply, ents }, "frelyord")).toEqual([]);
    expect(entDots(reply)).toEqual([]);
  });

  it("in Frelyord are named in a line below the map, which is empty when nobody is there", () => {
    expect(frelyordText(reply)).toBe("In Frelyord: Ann, Carl");
    expect(frelyordText({ ...reply, frelyord: [] })).toBe("");
    expect(frelyordText(null)).toBe("");
  });
});

describe("the tab of Frelyord", () => {
  const meadow = { mapId: "frelyord" as const, ...playerSpawnPoint(FRELYORD_MAP) };

  it("opens first for a player in Frelyord; the town tab for everybody else", () => {
    expect(tabFor(meadow)).toBe("frelyord");
    expect(tabFor({ mapId: "kitchen", x: 50, y: 50 })).toBe("town");
    expect(tabFor(null)).toBe("town");
  });

  it("has the pin of a player in Frelyord, and none of a player in the town", () => {
    expect(pinPoint(meadow, "frelyord")).toEqual(mapPoint(FRELYORD_MAP, meadow.x, meadow.y));
    expect(pinPoint({ mapId: "town", ...playerSpawnPoint(TOWN_MAP) }, "frelyord")).toBeNull();
  });

  it("comes with its own line below the map", () => {
    expect(whereText(meadow, "frelyord")).toMatch(/^You are here: /);
    expect(whereText({ mapId: "town", ...playerSpawnPoint(TOWN_MAP) }, "frelyord")).toMatch(/not in Frelyord/);
    expect(whereText(null, "frelyord")).toBe("Join the game to see what you have explored.");
    expect(whereText(meadow)).toBe("You are in Frelyord: see its tab.");
  });

  it("shows the friends in Frelyord at their place, and does not name them in a line", () => {
    const reply = { type: "mapPlayers" as const, players: [], frelyord: [{ name: "Ann", x: 4000, y: 4000, friend: true }], explored: "" };
    expect(playerDots(reply, "frelyord")).toEqual([{ name: "Ann", at: mapPoint(FRELYORD_MAP, 4000, 4000), friend: true }]);
    expect(playerDots(reply, "town")).toEqual([]);
    expect(frelyordText(reply, "frelyord")).toBe("");
  });

  it("draws the lands of fire in colors of their own, on the town map not at the dragon's nest", () => {
    const frelyord = roughMap(FRELYORD_MAP);
    const lands = new Set(Array.from(frelyord.cells, (i) => LANDS[i]));
    expect(lands.has("lava")).toBe(true);
    expect(lands.has("ash")).toBe(true);
    const fire = Array.from(rough.cells, (i, cell) => ({ land: LANDS[i], x: (cell % rough.width) * CELL })).filter(({ land }) => land === "lava" || land === "ash");
    expect(fire.length).toBeGreaterThan(1000);
    expect(fire.every(({ x }) => x < 900)).toBe(true);
  });

  it("knows which places are explored", () => {
    const explored = emptyExplored(FRELYORD_MAP.width, FRELYORD_MAP.height);
    explore(explored, 4000, 4000);
    expect(exploredAt(explored, 400, 400)).toBe(true);
    expect(exploredAt(explored, 100, 100)).toBe(false);
  });
});
