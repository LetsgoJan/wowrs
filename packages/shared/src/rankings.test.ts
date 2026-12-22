import { describe, it, expect } from "vitest";
import { BOSSES, ELDERGROVE_ANCIENT, JOB_IDS, NPC_TYPES, TIDE_WARDEN, parseClientMessage, rankBy } from ".";
import { BOSS_KILLS, KILLABLE_NPCS, RANKINGS, TOTAL_LEVEL, count, isRankingId, jobCounter, killCounter, parseCounts, plural, type Counts } from "./rankings";

describe("the rankings", () => {
  it("are every kind of NPC once, the Tide Warden, the bosses, every job, and the overall and other ones, each with its own id", () => {
    expect(KILLABLE_NPCS).toEqual([...new Set(NPC_TYPES.map((t) => t.name)), TIDE_WARDEN, ELDERGROVE_ANCIENT]);
    // The bosses have their own group, with all of them together first.
    expect(RANKINGS.filter((r) => r.group === "Bosses").map((r) => [r.id, r.title])).toEqual([
      [BOSS_KILLS, "All bosses"],
      [killCounter("Dragon"), "Dragons"],
      [killCounter(TIDE_WARDEN), "Tide Wardens"],
      [killCounter(ELDERGROVE_ANCIENT), "Eldergrove Ancients"],
    ]);
    expect(RANKINGS.filter((r) => r.group === "Kills" && BOSSES.some((b) => r.id === killCounter(b)))).toEqual([]);
    expect(KILLABLE_NPCS).toContain("Baby Giant");
    for (const name of KILLABLE_NPCS) expect(isRankingId(killCounter(name))).toBe(true);
    for (const job of JOB_IDS) expect(isRankingId(jobCounter(job))).toBe(true);
    expect(new Set(RANKINGS.map((r) => r.id)).size).toBe(RANKINGS.length);
    expect(new Set(RANKINGS.map((r) => r.title)).size).toBe(RANKINGS.length);
    expect(RANKINGS[0].id).toBe(TOTAL_LEVEL);
    expect(isRankingId("kill:Nobody")).toBe(false);
  });

  it("name the kinds of NPCs in plural", () => {
    expect(["Goblin", "Wolf", "Snow Fox", "Harpy", "Mosquito", "Leech", "Mountain Goat", "Baby Giant"].map(plural)).toEqual([
      "Goblins", "Wolves", "Snow Foxes", "Harpies", "Mosquitoes", "Leeches", "Mountain Goats", "Baby Giants",
    ]);
  });

  it("are asked for by id; an unknown one is the total level", () => {
    expect(parseClientMessage(JSON.stringify({ type: "leaderboard", page: 2, ranking: "kill:Goblin" }))).toEqual({ type: "leaderboard", page: 2, ranking: "kill:Goblin" });
    expect(parseClientMessage(JSON.stringify({ type: "leaderboard", page: 0, ranking: "hacks" }))).toEqual({ type: "leaderboard", page: 0, ranking: TOTAL_LEVEL });
  });

  it("rank by the number, equal numbers by name, without those at 0", () => {
    expect(rankBy([{ name: "Cy", value: 3 }, { name: "Al", value: 0 }, { name: "Bo", value: 5 }, { name: "Ab", value: 3 }])).toEqual([
      { rank: 1, name: "Bo", value: 5 },
      { rank: 2, name: "Ab", value: 3 },
      { rank: 3, name: "Cy", value: 3 },
    ]);
  });
});

describe("the counters", () => {
  it("count up", () => {
    const counts: Counts = {};
    count(counts, "kills");
    count(counts, "kills");
    count(counts, "coinsEarned", 40);
    expect(counts).toEqual({ kills: 2, coinsEarned: 40 });
  });

  it("are read back with only what is right", () => {
    expect(parseCounts({ kills: 3, "kill:Goblin": 2, deaths: -1, coinsEarned: 1.5, hacks: 9, "job:fishing": 4 })).toEqual({ kills: 3, "kill:Goblin": 2, "job:fishing": 4 });
    expect(parseCounts(null)).toEqual({});
    expect(parseCounts([1])).toEqual({});
  });
});

describe("the bosses", () => {
  it("are the Dragon, the Tide Warden and the Eldergrove Ancient", () => {
    expect(BOSSES).toEqual(["Dragon", TIDE_WARDEN, ELDERGROVE_ANCIENT]);
    expect(NPC_TYPES.some((t) => t.name === "Dragon")).toBe(true);
  });
});
