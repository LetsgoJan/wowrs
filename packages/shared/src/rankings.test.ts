import { describe, it, expect } from "vitest";
import { BOSSES, BOUNTY_DIFFICULTIES, ELDERGROVE_ANCIENT, JOB_IDS, NPC_TYPES, TIDE_WARDEN, SOLO_BOSS_NAMES, parseClientMessage, parseFeats, rankBy, rankFeat } from ".";
import { BOSS_COUNTERS, BOSS_KILLS, BOUNTIES_DONE, KEPT_RANKINGS, KILLABLE_NPCS, KILLS, NPC_KILL_RANKINGS, RANKINGS, TOTAL_LEVEL, bountyCounter, count, isRankingId, jobCounter, killCounter, parseCounts, plural, type Counts } from "./rankings";

describe("the rankings", () => {
  it("are the bosses, the bounties, every job, and the overall and other ones, each with its own id", () => {
    expect(KILLABLE_NPCS).toEqual([...new Set(NPC_TYPES.map((t) => t.name)), TIDE_WARDEN, ELDERGROVE_ANCIENT]);
    // The bosses have their own group, with all of them together first.
    expect(RANKINGS.filter((r) => r.group === "Bosses").map((r) => [r.id, r.title])).toEqual([
      [BOSS_KILLS, "All bosses"],
      [killCounter("Dragon"), "Dragons"],
      [killCounter(TIDE_WARDEN), "Tide Wardens"],
      [killCounter(ELDERGROVE_ANCIENT), "Eldergrove Ancients"],
      [killCounter(SOLO_BOSS_NAMES.hermit), "The Tide Hermit"],
      [killCounter(SOLO_BOSS_NAMES.wire), "The Living Wire"],
      // The game does not tell these two names.
      [killCounter(SOLO_BOSS_NAMES.bones), "The Bone Pit"],
      [killCounter(SOLO_BOSS_NAMES.hour), "A hidden boss"],
    ]);
    expect(RANKINGS.filter((r) => r.group === "Bounties").map((r) => [r.id, r.title])).toEqual([
      [BOUNTIES_DONE, "Total bounties"],
      ["bounties:easy", "Easy bounties"],
      ["bounties:normal", "Normal bounties"],
      ["bounties:hard", "Hard bounties"],
    ]);
    expect(KILLABLE_NPCS).toContain("Baby Giant");
    for (const id of [KILLS, ...BOSS_COUNTERS]) expect(isRankingId(id)).toBe(true);
    for (const job of JOB_IDS) expect(isRankingId(jobCounter(job))).toBe(true);
    expect(new Set(RANKINGS.map((r) => r.id)).size).toBe(RANKINGS.length);
    expect(new Set(RANKINGS.map((r) => r.title)).size).toBe(RANKINGS.length);
    expect(RANKINGS[0].id).toBe(TOTAL_LEVEL);
    expect(isRankingId("kill:Nobody")).toBe(false);
  });

  it("do not show the kills of normal NPCs, but keep them and their best places", () => {
    const normal = KILLABLE_NPCS.filter((n) => !BOSSES.includes(n)).map(killCounter);
    expect(NPC_KILL_RANKINGS.map((r) => r.id)).toEqual(normal);
    expect(normal.filter(isRankingId)).toEqual([]);
    expect(new Set(KEPT_RANKINGS.map((r) => r.id)).size).toBe(RANKINGS.length + normal.length);
    const counts = Object.fromEntries(normal.map((id) => [id, 3]));
    expect(parseCounts(counts)).toEqual(counts);
    expect(parseFeats({ [rankFeat("kill:Goblin")]: 7 })).toEqual({ [rankFeat("kill:Goblin")]: 7 });
  });

  it("name the kinds of NPCs in plural", () => {
    expect(["Goblin", "Wolf", "Snow Fox", "Harpy", "Mosquito", "Leech", "Mountain Goat", "Baby Giant"].map(plural)).toEqual([
      "Goblins", "Wolves", "Snow Foxes", "Harpies", "Mosquitoes", "Leeches", "Mountain Goats", "Baby Giants",
    ]);
  });

  it("are asked for by id; an unknown one is the total level", () => {
    expect(parseClientMessage(JSON.stringify({ type: "leaderboard", page: 2, ranking: "kill:Dragon" }))).toEqual({ type: "leaderboard", page: 2, ranking: "kill:Dragon" });
    expect(parseClientMessage(JSON.stringify({ type: "leaderboard", page: 0, ranking: "hacks" }))).toEqual({ type: "leaderboard", page: 0, ranking: TOTAL_LEVEL });
    expect(parseClientMessage(JSON.stringify({ type: "leaderboard", page: 0, ranking: "kill:Goblin" }))).toEqual({ type: "leaderboard", page: 0, ranking: TOTAL_LEVEL });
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
    const bosses = Object.fromEntries([...BOSS_COUNTERS, ...BOUNTY_DIFFICULTIES.map(bountyCounter)].map((id) => [id, 1]));
    expect(parseCounts(bosses)).toEqual(bosses);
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
