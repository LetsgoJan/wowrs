import { describe, it, expect } from "vitest";
import { parseMap, tileCenter } from "./map";
import { isNpcName } from "./npcs";
import { mapObstacles } from "./workObjects";
import { JOB_IDS, JOB_ITEMS, itemValue, jobOfItem, JOBS } from "./jobs";
import { JOB_NPCS, jobHint, mapJobNpcs, mapStations, nothingToHandIn, rawItemMissing, stationHint, STATIONS, STATION_TYPES, supplyOf } from "./jobStations";

const map = (rows: string[]) => parseMap(rows[0].length, rows.length, rows.join(""));

describe("job items", () => {
  it("every job gives its own item, worth the job's coins; raw items are worth nothing", () => {
    expect(new Set(JOB_IDS.map((j) => JOB_ITEMS[j].item)).size).toBe(JOB_IDS.length);
    expect(itemValue("fish")).toBe(JOBS.fishing.coins);
    expect(itemValue("barrelOfAle")).toBe(91);
    expect(itemValue("ironOre")).toBe(0);
    expect(jobOfItem("log")).toBe("woodcutting");
    expect(jobOfItem("rawMeat")).toBe(null);
  });

  it("only the processing jobs have a raw item, which no job gives", () => {
    const processing = JOB_IDS.filter((j) => JOB_ITEMS[j].raw);
    expect(processing).toEqual(["smelting", "cooking", "brewing"]);
    for (const j of processing) expect(jobOfItem(JOB_ITEMS[j].raw!)).toBe(null);
  });
});

describe("supply and deposit objects", () => {
  it("every job has one deposit object, and every processing job one supply object", () => {
    for (const job of JOB_IDS) {
      const of = STATION_TYPES.filter((t) => STATIONS[t].job === job);
      expect(of.filter((t) => STATIONS[t].kind === "deposit")).toHaveLength(1);
      expect(of.filter((t) => STATIONS[t].kind === "supply")).toHaveLength(JOB_ITEMS[job].raw ? 1 : 0);
    }
    expect(supplyOf("brewing")).toBe("maltSacks");
    expect(supplyOf("fishing")).toBe(null);
  });

  it("stand in the center of their marker tiles and block like altars", () => {
    const m = map(["g(g", "gPg", "-gg"]);
    expect(mapStations(m).map((s) => [s.type, s.job, s.kind, s.x, s.y])).toEqual([
      ["fishBasket", "fishing", "deposit", tileCenter(1), tileCenter(0)],
      ["oreCrate", "smelting", "supply", tileCenter(0), tileCenter(2)],
    ]);
    expect(mapObstacles(m)).toEqual([
      { x: tileCenter(1), y: tileCenter(0), radius: 12 },
      { x: tileCenter(0), y: tileCenter(2), radius: 12 },
    ]);
  });

  it("tell what is missing", () => {
    expect(rawItemMissing("smelting")).toBe("You need iron ore. Take some from the crate.");
    expect(rawItemMissing("cooking")).toBe("You need raw meat. Take some from the barrel.");
    expect(rawItemMissing("brewing")).toBe("You need malt. Take some from the sacks.");
    expect(rawItemMissing("fishing")).toBe(null);
    expect(nothingToHandIn("woodcutting")).toBe("You have no logs.");
  });
});

describe("hints", () => {
  it("tell what E does at a work spot, a supply object and a deposit object", () => {
    expect(jobHint("woodcutting")).toBe("Press {action} to chop trees");
    expect(stationHint(STATIONS.maltSacks)).toBe("Press {action} to take malt");
    expect(stationHint(STATIONS.woodpile)).toBe("Press {action} to hand in logs");
  });
});

describe("job NPCs", () => {
  it("stand on the tiles of their own marker, wherever that is", () => {
    // The Woodcutter's marker (β) next to the fish basket, the Fisher's (α) on the far side.
    const m = map(["β(gggggggα", "gPgggggggg"]);
    expect(mapJobNpcs(m)).toEqual([
      { job: "woodcutting", x: tileCenter(0), y: tileCenter(0) },
      { job: "fishing", x: tileCenter(9), y: tileCenter(0) },
    ]);
  });

  it("every job NPC has its own marker", () => {
    expect(new Set(JOB_IDS.map((j) => JOB_NPCS[j].marker)).size).toBe(JOB_IDS.length);
  });

  it("their names are not allowed as player names", () => {
    expect(isNpcName("cook")).toBe(true);
    expect(isNpcName("ICE SAWYER")).toBe(true);
    expect(Object.keys(JOB_NPCS)).toEqual([...JOB_IDS]);
  });
});

describe("the starter town", () => {
  it("has a job NPC and a deposit object for every job, and a supply object for every processing job (those of smelting and cooking inside their houses)", async () => {
    const { TOWN_MAP, SMITHY_MAP, KITCHEN_MAP } = await import("./maps");
    const npcs = [TOWN_MAP, SMITHY_MAP, KITCHEN_MAP].flatMap((m) => mapJobNpcs(m)).map((n) => n.job).sort();
    expect(npcs).toEqual([...JOB_IDS].sort());
    const stations = [TOWN_MAP, SMITHY_MAP, KITCHEN_MAP].flatMap((m) => mapStations(m)).map((s) => s.type).sort();
    expect(stations).toEqual([...STATION_TYPES].sort());
  });
});
