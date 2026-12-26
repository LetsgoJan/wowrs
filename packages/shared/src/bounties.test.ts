import { describe, it, expect } from "vitest";
import { BOUNTY_KILLS, BOUNTY_KINDS, bountyKind, parseBounty, pickBounty } from "./bounties";
import { MAPS } from "./maps";
import { NPC_TYPES } from "./npcs";
import { tileCenter } from "./map";
import { placeNameAt } from "./zones";

describe("the kinds of the bounties", () => {
  it("are six kinds of the mountains, with at least 15 of each in Stonecrown and Frostpeak", () => {
    expect(BOUNTY_KINDS.map((k) => k.npc)).toEqual(["Mountain Goat", "Harpy", "Snow Leopard", "Storm Spirit", "Mountain Troll", "Stone Golem"]);
    for (const { npc } of BOUNTY_KINDS) {
      const marker = NPC_TYPES.find((t) => t.name === npc)!.spawnMarker;
      const there = MAPS.town.markers.filter(
        (m) => m.type === marker && ["Stonecrown", "Frostpeak"].includes(placeNameAt("town", tileCenter(m.tileX), tileCenter(m.tileY)) ?? ""),
      );
      expect(there.length, npc).toBeGreaterThanOrEqual(15);
    }
  });

  it("give 10% of the health of 10 of them in coins, and 50% of the health of each as extra XP", () => {
    expect(["Mountain Goat", "Storm Spirit"].map((n) => [bountyKind(n)!.reward, bountyKind(n)!.xp])).toEqual([[650, 325], [1100, 550]]);
  });

  it("say where they live, first where most of them live", () => {
    expect(["Mountain Goat", "Harpy", "Storm Spirit", "Mountain Troll"].map((n) => bountyKind(n)!.where)).toEqual([
      "in Stonecrown and The Great Plain",
      "in Stonecrown",
      "in Frostpeak and Stonecrown",
      "in Stonecrown and Eldergrove",
    ]);
  });
});

describe("picking a bounty", () => {
  const all = (level: number, not?: string) => new Set(Array.from({ length: 100 }, (_, i) => pickBounty(level, i / 100, not)));

  it("takes a kind of at most 5 levels above the average level", () => {
    for (const level of [36, 40, 45]) for (const k of all(level)) expect(k.level).toBeLessThanOrEqual(level + 5);
    expect(all(60).size).toBe(BOUNTY_KINDS.length);
  });

  it("takes the weakest when all are too strong, and never the kind the player does not want", () => {
    expect([...all(1)].map((k) => k.npc)).toEqual(["Mountain Goat"]);
    expect([...all(1, "Mountain Goat")].map((k) => k.npc)).not.toContain("Mountain Goat");
    expect([...all(60, "Harpy")].map((k) => k.npc)).not.toContain("Harpy");
  });
});

describe("reading a saved bounty", () => {
  it("keeps a right one and drops the rest", () => {
    expect(parseBounty({ npc: "Harpy", spawns: ["a", "b"] })).toEqual({ npc: "Harpy", spawns: ["a", "b"] });
    const many = Array.from({ length: BOUNTY_KILLS + 1 }, (_, i) => `${i}`);
    for (const raw of [null, 3, {}, { npc: "Goblin", spawns: [] }, { npc: "Harpy", kills: 4 }, { npc: "Harpy", spawns: [1] }, { npc: "Harpy", spawns: ["a", "a"] }, { npc: "Harpy", spawns: many }]) {
      expect(parseBounty(raw)).toBeUndefined();
    }
  });
});
