import { describe, it, expect } from "vitest";
import { BOUNTY_KILLS, BOUNTY_KINDS, bountyKind, parseBounty, pickBounty } from "./bounties";

describe("the kinds of the bounties", () => {
  it("are not the bosses, nor those there is only one of", () => {
    for (const npc of ["Dragon", "Tide Warden", "Giant", "Baby Giant", "Hydra"]) expect(bountyKind(npc), npc).toBeUndefined();
    expect(BOUNTY_KINDS.length).toBeGreaterThan(30);
  });

  it("give 10% of the health of 10 of them in coins", () => {
    expect(["Baby Goblin", "Goblin", "Mammoth"].map((n) => bountyKind(n)!.reward)).toEqual([50, 385, 3405]);
  });

  it("say where they live", () => {
    expect(["Baby Goblin", "Goblin", "Wolf", "Harpy", "Mammoth", "Shark", "Granite Golem"].map((n) => bountyKind(n)!.where)).toEqual([
      "around the town",
      "on the Driftmoor Coast",
      "in Eldergrove",
      "in Stonecrown",
      "in the Rimefrost, in Frelyord",
      "on the Shattered Isles, in Frelyord",
      "in Giant's Reach, in Frelyord",
    ]);
  });
});

describe("picking a bounty", () => {
  const all = (level: number, frelyord: boolean, not?: string) => new Set(Array.from({ length: 100 }, (_, i) => pickBounty(level, frelyord, i / 100, not)));

  it("takes a kind of 15 levels below to 5 above the average level", () => {
    for (const level of [1, 10, 20, 35, 50]) {
      for (const k of all(level, true)) {
        expect(k.level).toBeGreaterThanOrEqual(level - 15);
        expect(k.level).toBeLessThanOrEqual(level + 5);
      }
    }
  });

  it("only sends players to Frelyord that can go there", () => {
    expect([...all(35, false)].every((k) => k.mapId === "town")).toBe(true);
    expect([...all(35, true)].some((k) => k.mapId === "frelyord")).toBe(true);
  });

  it("takes the nearest when none fits, and never the kind the player does not want", () => {
    const best = pickBounty(99, true, 0);
    expect(best.level).toBe(Math.max(...BOUNTY_KINDS.map((k) => k.level)));
    expect(pickBounty(99, true, 0, best.npc).npc).not.toBe(best.npc);
    expect([...all(1, false, "Baby Goblin")].map((k) => k.npc)).not.toContain("Baby Goblin");
  });
});

describe("reading a saved bounty", () => {
  it("keeps a right one and drops the rest", () => {
    expect(parseBounty({ npc: "Goblin", kills: 4 })).toEqual({ npc: "Goblin", kills: 4 });
    for (const raw of [null, 3, {}, { npc: "Dragon", kills: 1 }, { npc: "Goblin", kills: -1 }, { npc: "Goblin", kills: 1.5 }, { npc: "Goblin", kills: BOUNTY_KILLS + 1 }]) {
      expect(parseBounty(raw)).toBeUndefined();
    }
  });
});
