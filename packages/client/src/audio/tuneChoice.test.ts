import { describe, it, expect } from "vitest";
import { GROVE, INTERIOR_IDS, MAP_IDS, ZONES, isInterior } from "@prymoris/shared";
import { BattlePart, TuneChoice, ZONE_TUNES, ZONE_TUNE_AFTER_MS, tuneOf } from "./tuneChoice";

describe("the tune of a place", () => {
  it("is another one in the four lands next to the town and on every big map; every zone has one, and the zones of Frelyord have that of Frelyord", () => {
    const zones = ["Driftmoor Coast", "Eldergrove", "Stonecrown", "Frostpeak"] as const;
    const bigMaps = MAP_IDS.filter((m) => !isInterior(m));
    const tunes = [...zones.map((zone) => tuneOf({ mapId: "town", zone })), ...bigMaps.map((mapId) => tuneOf({ mapId, zone: null }))];
    expect(new Set(tunes).size).toBe(zones.length + bigMaps.length);
    for (const z of ZONES.filter((z) => z.mapId === "town")) expect(ZONE_TUNES[z.name]).toBeDefined();
    for (const z of ZONES.filter((z) => z.mapId === "frelyord")) expect(tuneOf({ mapId: "frelyord", zone: z.name })).toBe("frelyord");
  });

  it("inside a house is that of the town", () => {
    for (const mapId of INTERIOR_IDS) expect(tuneOf({ mapId, zone: null })).toBe("town");
  });

  it("on the title screen is that of the town", () => {
    expect(tuneOf(null)).toBe("town");
  });
});

describe("changing the tune", () => {
  const town = { mapId: "town", zone: null } as const;
  const forest = { mapId: "town", zone: "Eldergrove" } as const;
  const rock = { mapId: "town", zone: "Stonecrown" } as const;

  it("starts right away with the tune of where the player is, also after the title screen", () => {
    const choice = new TuneChoice();
    expect(choice.update(0, null)).toBe("town");
    expect(choice.update(250, forest)).toBe("eldergrove");
  });

  it("waits until the player has been in the new zone for a while", () => {
    const choice = new TuneChoice();
    choice.update(0, town);
    expect(choice.update(1000, forest)).toBe("town");
    expect(choice.update(1000 + ZONE_TUNE_AFTER_MS - 1, forest)).toBe("town");
    expect(choice.update(1000 + ZONE_TUNE_AFTER_MS, forest)).toBe("eldergrove");
  });

  it("does not change on a short visit, and counts again for every zone", () => {
    const choice = new TuneChoice();
    choice.update(0, forest);
    choice.update(1000, rock);
    expect(choice.update(3000, forest)).toBe("eldergrove");
    expect(choice.update(6000, rock)).toBe("eldergrove");
    expect(choice.update(6000 + ZONE_TUNE_AFTER_MS, rock)).toBe("stonecrown");
  });

  it("changes right away when a battle begins, when the Tide Warden comes and when it is over", () => {
    const choice = new TuneChoice();
    const coast = { mapId: "town", zone: "Driftmoor Coast" } as const;
    expect(choice.update(0, coast)).toBe("driftmoor");
    expect(choice.update(250, { ...coast, battle: "sea" })).toBe("seaAttack");
    expect(choice.update(500, { ...coast, battle: "warden" })).toBe("tideWarden");
    expect(choice.update(750, { ...coast, battle: null })).toBe("driftmoor");
  });

  it("the Tide Warden keeps his tune until the player leaves the battle", () => {
    const part = new BattlePart();
    const parts = ([[false, []], [true, ["Tide Brute"]], [true, ["Tide Warden"]], [true, []], [false, []], [true, []]] as const).map(([inBattle, names]) => {
      part.update(inBattle ? "village" : null, names.map((name) => ({ name })), { x: 0, y: 0 });
      return part.current;
    });
    expect(parts).toEqual([null, "sea", "warden", "warden", null, "sea"]);
  });

  it("the Wizard of the starting zone has the tune of a boss", () => {
    const part = new BattlePart();
    part.update("trial", [{ name: "Wizard" }], { x: 0, y: 0 });
    expect(tuneOf({ mapId: "town", zone: "Driftmoor Coast", battle: part.current })).toBe("tideWarden");
  });

  it("the Eldergrove Ancient has its tune for who is in the grove while it is awake", () => {
    const part = new BattlePart();
    const at = (names: string[], me: { x: number; y: number } | null) => {
      part.update(null, names.map((name) => ({ name })), me);
      return part.current;
    };
    expect(at(["Eldergrove Ancient"], { x: GROVE.x + GROVE.radius, y: GROVE.y })).toBe("ancient");
    expect(at(["Eldergrove Ancient"], { x: GROVE.x + GROVE.radius + 100, y: GROVE.y })).toBeNull();
    expect(at(["Ancient Tree"], GROVE)).toBeNull(); // asleep
    expect(at(["Eldergrove Ancient"], null)).toBeNull();
  });

  it("changes right away when the fight with the Eldergrove Ancient begins, and a while after it is over", () => {
    const choice = new TuneChoice();
    const fight = { ...forest, battle: "ancient" } as const;
    expect(choice.update(0, forest)).toBe("eldergrove");
    expect(choice.update(250, fight)).toBe("ancient");
    expect(choice.update(1000, forest)).toBe("ancient");
    expect(choice.update(3000, fight)).toBe("ancient"); // back in time
    expect(choice.update(6000, forest)).toBe("ancient");
    expect(choice.update(6000 + ZONE_TUNE_AFTER_MS, forest)).toBe("eldergrove");
    expect(choice.update(11_000, fight)).toBe("ancient"); // again right away
    expect(choice.update(11_250, { mapId: "frelyord", zone: null })).toBe("frelyord");
  });

  it("changes right away on another map", () => {
    const choice = new TuneChoice();
    choice.update(0, rock);
    expect(choice.update(250, { mapId: "frelyord", zone: null })).toBe("frelyord");
  });
});
