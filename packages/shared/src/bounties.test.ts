import { describe, it, expect } from "vitest";
import { BOUNTY_DIFFICULTIES, BOUNTY_KILLS, BOUNTY_KINDS, BOUNTY_RARE_KILLS, bountyKind, bountyReward, bountyTalisman, easierBounties, parseBounty, pickBounty, type BountyDifficulty } from "./bounties";
import { MAPS } from "./maps";
import { NPC_TYPES } from "./npcs";
import { TALISMAN_ITEMS } from "./shop";

const of = (difficulty: BountyDifficulty) => BOUNTY_KINDS.filter((k) => k.difficulties.includes(difficulty));
const names = (difficulty: BountyDifficulty) => of(difficulty).map((k) => k.npc);
const spawnsOf = (npc: string, maps: readonly ("town" | "frelyord")[] = ["town", "frelyord"]) => {
  const marker = NPC_TYPES.find((t) => t.name === npc)!.spawnMarker;
  return maps.reduce((sum, m) => sum + MAPS[m].markers.filter((x) => x.type === marker).length, 0);
};

describe("the kinds of the bounties", () => {
  it("are weak for easy, up to strong for hard, and overlap in between", () => {
    const range = (d: BountyDifficulty) => [Math.min(...of(d).map((k) => k.level)), Math.max(...of(d).map((k) => k.level))];
    expect(BOUNTY_DIFFICULTIES.map(range)).toEqual([[1, 38], [30, 60], [52, 93]]);
    expect(BOUNTY_DIFFICULTIES.map((d) => of(d).length)).toEqual([19, 18, 38]);
    expect(bountyKind("Ent")!.difficulties).toEqual(["easy", "normal"]);
    expect(bountyKind("Harpy")!.difficulties).toEqual(["normal"]);
    expect(bountyKind("Stone Golem")!.difficulties).toEqual(["normal", "hard"]);
    expect(bountyKind("Kraken")!.difficulties).toEqual(["hard"]);
  });

  it("are never a boss or the Giant", () => {
    for (const npc of ["Dragon", "Giant", "Baby Giant"]) expect(bountyKind(npc), npc).toBeUndefined();
  });

  it("ask for 10 different ones when there are enough, and for 5 of a rare kind, only in hard bounties", () => {
    for (const k of BOUNTY_KINDS) {
      expect(k.rare, k.npc).toBe(spawnsOf(k.npc) < 15);
      expect(k.kills, k.npc).toBe(k.rare ? BOUNTY_RARE_KILLS : BOUNTY_KILLS);
      if (k.rare) expect(k.difficulties, k.npc).toEqual(["hard"]);
    }
  });

  it("give 10% of the health of all of them in coins, 20% for a hard one, and 50% of the health of each as extra XP", () => {
    const reward = (npc: string, d: BountyDifficulty) => bountyReward(bountyKind(npc)!, d);
    expect([reward("Mountain Goat", "normal"), reward("Storm Spirit", "normal"), reward("Storm Spirit", "hard")]).toEqual([650, 1100, 2200]);
    expect([reward("Giant Spider", "hard"), reward("Kraken", "hard")]).toEqual([4200, 8100]);
    expect(bountyKind("Mountain Goat")!.xp).toBe(325);
  });

  it("say where they live, first where most of them live", () => {
    expect(["Mountain Goat", "Harpy", "Ent", "Kraken"].map((n) => bountyKind(n)!.where)).toEqual([
      "in Stonecrown and The Great Plain",
      "in Stonecrown",
      "in Eldergrove, and in Frelyord in The Thornwood",
      "in Delta Marsh",
    ]);
  });
});

describe("the talisman of a bounty", () => {
  it("comes 1 in 100 times with an easy one, 1 in 25 with a normal one and 1 in 5 with a hard one", () => {
    for (const [difficulty, chance] of [["easy", 0.01], ["normal", 0.04], ["hard", 0.2]] as const) {
      expect(bountyTalisman(difficulty, chance - 1e-6, 0), difficulty).not.toBeNull();
      expect(bountyTalisman(difficulty, chance + 1e-6, 0), difficulty).toBeNull();
    }
  });

  it("is a random one, each as likely as the others", () => {
    const got = Array.from({ length: 70 }, (_, i) => bountyTalisman("hard", 0, (i + 0.5) / 70));
    for (const item of TALISMAN_ITEMS) expect(got.filter((i) => i === item), item).toHaveLength(10);
  });
});

describe("picking a bounty", () => {
  const all = (difficulty: BountyDifficulty, averageLevel: number, { not, frelyord = true }: { not?: string[]; frelyord?: boolean } = {}) =>
    new Set(Array.from({ length: 200 }, (_, i) => pickBounty(difficulty, { averageLevel, frelyord }, i / 200, not)));

  it("takes a kind of the difficulty, of at most 5 levels above the average level", () => {
    for (const level of [36, 40, 45]) for (const k of all("normal", level)) expect(k.level).toBeLessThanOrEqual(level + 5);
    for (const d of ["normal", "hard"] as const) expect([...all(d, 99)].map((k) => k.npc)).toEqual(names(d));
  });

  it("takes the weakest when all are too strong", () => {
    expect([...all("normal", 1)].map((k) => k.npc)).toEqual(["Ent"]);
    for (const k of all("hard", 1)) expect(k.level).toBe(52);
  });

  it("gives babies only below an average level of 20", () => {
    const babies = (level: number) => [...all("easy", level)].filter((k) => k.npc.startsWith("Baby ")).length;
    expect([babies(1), babies(19), babies(20), babies(99)]).toEqual([3, 3, 0, 0]);
  });

  it("never gives a kind that the player had just before", () => {
    expect([...all("easy", 40)].map((k) => k.npc)).toContain("Ent");
    expect([...all("easy", 40, { not: ["Ent"] })].map((k) => k.npc)).not.toContain("Ent");
    // Also when it is the only one that fits: then the next weakest.
    for (const d of BOUNTY_DIFFICULTIES) {
      const had = [...all(d, 1, { frelyord: false })].map((k) => k.npc);
      const next = [...all(d, 1, { not: had, frelyord: false })];
      expect(next.length).toBeGreaterThan(0);
      for (const k of next) expect(had).not.toContain(k.npc);
    }
  });

  it("gives a player that cannot go to Frelyord only what it can finish without it", () => {
    for (const d of BOUNTY_DIFFICULTIES)
      for (const level of [1, 19, 20, 50, 99])
        for (const k of all(d, level, { frelyord: false })) expect(spawnsOf(k.npc, ["town"]), k.npc).toBeGreaterThanOrEqual(k.rare ? 1 : BOUNTY_KILLS);
    expect([...all("easy", 99, { frelyord: false })].map((k) => k.npc)).not.toContain("Gollum");
    expect([...all("easy", 99)].map((k) => k.npc)).toContain("Gollum");
  });

  it("can only be swapped for an easier one", () => {
    expect(BOUNTY_DIFFICULTIES.map(easierBounties)).toEqual([[], ["easy"], ["normal", "easy"]]);
  });
});

describe("reading a saved bounty", () => {
  it("keeps a right one and drops the rest", () => {
    const right = { npc: "Harpy", difficulty: "normal", spawns: ["a", "b"] };
    expect(parseBounty(right)).toEqual(right);
    const many = Array.from({ length: BOUNTY_KILLS + 1 }, (_, i) => `${i}`);
    const wrong = [{ npc: "Dragon" }, { difficulty: "hard" }, { difficulty: "easy" }, { difficulty: 3 }, { spawns: undefined }, { spawns: [1] }, { spawns: ["a", "a"] }, { spawns: many }];
    for (const raw of [null, 3, {}, ...wrong.map((w) => ({ ...right, ...w }))]) expect(parseBounty(raw)).toBeUndefined();
  });

  it("makes one from before the difficulties a normal one", () => {
    expect(parseBounty({ npc: "Harpy", spawns: ["a"] })).toEqual({ npc: "Harpy", difficulty: "normal", spawns: ["a"] });
  });

  it("lets the same spawn count more than once only for a rare kind, up to 5", () => {
    const kraken = (n: number) => ({ npc: "Kraken", difficulty: "hard", spawns: Array.from({ length: n }, () => "a") });
    expect(parseBounty(kraken(5))).toEqual(kraken(5));
    expect(parseBounty(kraken(6))).toBeUndefined();
  });
});
