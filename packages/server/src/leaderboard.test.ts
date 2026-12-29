import { describe, it, expect } from "vitest";
import { ARENA_RATING, meleeOnly } from "@prymoris/shared";
import { LEADERBOARD_PAGE_SIZE, rankCharacters, xpForLevel, type PerElement } from "@prymoris/shared";
import { STEP, startFortyPaces } from "./fortyPacesState";
import { LEADERBOARD_CACHE_MS, LeaderboardCache, leaderboardReply, rank } from "./leaderboard";
import { Characters } from "./characters";
import { MemoryCharacterStore } from "./characterStore";
import { Game } from "./game";
import { parseProgress } from "./progress";
import { openMap } from "./testBalls";

const fakeProgress = () => ({ ...parseProgress("{}", "fire"), mapId: "town" as const, position: null });

const xp = (levels: Partial<PerElement> = {}): PerElement =>
  Object.fromEntries((["fire", "lava", "earth", "nature", "ice", "water", "air"] as const).map((e) => [e, xpForLevel(levels[e] ?? 1)])) as PerElement;

describe("the leaderboard", () => {
  it("ranks by total level, then by all XP, then by name, with the best element", () => {
    const rows = rankCharacters([
      { name: "Low", styleXp: meleeOnly(xp()) },
      { name: "Bea", styleXp: meleeOnly(xp({ ice: 10 })) },
      { name: "Ann", styleXp: meleeOnly(xp({ fire: 10 })) },
      { name: "More", styleXp: meleeOnly({ ...xp({ water: 10 }), air: xpForLevel(1) + 1 }) },
      { name: "Top", styleXp: meleeOnly(xp({ lava: 5, earth: 12 })) },
    ]);
    expect(rows.map((r) => [r.rank, r.name, r.value])).toEqual([
      [1, "Top", 36],
      [2, "More", 30],
      [3, "Ann", 30],
      [4, "Bea", 30],
      [5, "Low", 21],
    ]);
    expect(rows[0]).toMatchObject({ best: "earth", bestLevel: 12 });
    expect(rows[4]).toMatchObject({ best: "fire", bestLevel: 1 });
  });

  it("gives a page, the number of pages and the own row; a page past the end is the last", () => {
    const ranking = rankCharacters(Array.from({ length: 60 }, (_, i) => ({ name: `P${String(i).padStart(2, "0")}`, styleXp: meleeOnly(xp({ fire: 1 + i })) })));
    const first = leaderboardReply("totalLevel", ranking, 0, "P00");
    expect(first).toMatchObject({ type: "leaderboard", ranking: "totalLevel", page: 0, pages: 3, own: { rank: 60, name: "P00" } });
    if (first.type !== "leaderboard") throw new Error();
    expect(first.rows).toHaveLength(LEADERBOARD_PAGE_SIZE);
    expect(first.rows[0].name).toBe("P59");
    const last = leaderboardReply("totalLevel", ranking, 9, undefined);
    expect(last).toMatchObject({ page: 2, own: null });
    if (last.type === "leaderboard") expect(last.rows).toHaveLength(10);
    expect(leaderboardReply("totalLevel", [], 0, "x")).toMatchObject({ page: 0, pages: 1, rows: [], own: null });
  });

  it("makes the ranking anew only after a while", () => {
    let made = 0;
    let time = 0;
    const cache = new LeaderboardCache(() => (made++, []), () => time);
    cache.get("totalLevel");
    time = LEADERBOARD_CACHE_MS - 1;
    cache.get("kills");
    expect(made).toBe(1);
    time = LEADERBOARD_CACHE_MS;
    cache.get("totalLevel");
    expect(made).toBe(2);
  });

  it("has every saved character, accounts and guests, with players in the game as they are now; no developers", () => {
    const store = new MemoryCharacterStore();
    store.create("Old", "hash", { ...fakeProgress(), styleXp: meleeOnly(xp({ fire: 5 })) });
    store.createGuest("Guest 7", "token", { ...fakeProgress(), styleXp: meleeOnly(xp({ ice: 3 })) });
    store.create("Dev", "hash", { ...fakeProgress(), styleXp: meleeOnly(xp({ fire: 99 })) });
    store.create("Bob", "hash", { ...fakeProgress(), styleXp: meleeOnly(xp()) });
    const game = new Game(() => 0.5, { frelyord: openMap(30), town: openMap(20) });
    const characters = new Characters(game, store);
    characters.devAccounts = new Set(["Dev"]);
    game.addPlayer("b", "Bob", { progress: { ...fakeProgress(), styleXp: meleeOnly(xp({ water: 20 })) } });
    expect(rank(characters.leaderboard(["b"]), "totalLevel").map((r) => [r.name, r.value])).toEqual([
      ["Bob", 40],
      ["Old", 25],
      ["Guest 7", 23],
    ]);
  });

  it("says which characters are online: the players in the game now", () => {
    const store = new MemoryCharacterStore();
    store.create("Old", "hash", { ...fakeProgress(), counts: { kills: 1 } });
    store.create("Bob", "hash", fakeProgress());
    const game = new Game(() => 0.5, { frelyord: openMap(30), town: openMap(20) });
    const characters = new Characters(game, store);
    game.addPlayer("b", "Bob", { progress: { ...fakeProgress(), counts: { kills: 2 } } });
    const online = (ranking: string) => rank(characters.leaderboard(["b"]), ranking).map((r) => [r.name, r.online ?? false]);
    expect(online("totalLevel").sort()).toEqual([["Bob", true], ["Old", false]]);
    expect(online("kills")).toEqual([["Bob", true], ["Old", false]]);
  });

  it("ranks by counters, XP, play time and quests done, without those at 0", () => {
    const of = (name: string, changes: object, playedMs = 0) => ({ name, progress: { ...fakeProgress(), ...changes }, playedMs });
    const done = { ...startFortyPaces(), step: STEP.done };
    const characters = [
      of("Ann", { counts: { kills: 3, "kill:Goblin": 3 }, styleXp: meleeOnly({ ...xp(), ice: 500 }) }, 60_000),
      of("Bob", { counts: { kills: 7, "job:fishing": 2 }, quests: { fortyPaces: done } }, 5_000),
      of("Cy", {}),
    ];
    const ranked = (ranking: string) => rank(characters, ranking).map((r) => [r.rank, r.name, r.value]);
    expect(ranked("kills")).toEqual([[1, "Bob", 7], [2, "Ann", 3]]);
    expect(ranked("kill:Goblin")).toEqual([[1, "Ann", 3]]);
    expect(ranked("job:fishing")).toEqual([[1, "Bob", 2]]);
    expect(ranked("deaths")).toEqual([]);
    expect(ranked("playTime")).toEqual([[1, "Ann", 60_000], [2, "Bob", 5_000]]);
    expect(ranked("quests")).toEqual([[1, "Bob", 1]]);
    expect(ranked("xp:ice")[0]).toEqual([1, "Ann", 500]);
  });

  it("ranks all bosses by their kills together, also those from before that ranking came", () => {
    const of = (name: string, counts: object) => ({ name, progress: { ...fakeProgress(), counts }, playedMs: 0 });
    const characters = [
      of("Ann", { "kill:Dragon": 2, "kill:Tide Warden": 1, "kill:Goblin": 9 }),
      of("Bob", { "kill:Tide Warden": 4, "kill:The Living Wire": 2 }),
      of("Cy", { "kill:Goblin": 5 }),
    ];
    expect(rank(characters, "bossKills").map((r) => [r.rank, r.name, r.value])).toEqual([[1, "Bob", 6], [2, "Ann", 3]]);
  });

  it("knows the play time of saved characters", () => {
    const store = new MemoryCharacterStore();
    store.create("Old", "hash", fakeProgress());
    store.addPlayTime([{ name: "Old", ms: 4000 }]);
    const characters = new Characters(new Game(() => 0.5, { frelyord: openMap(30), town: openMap(20) }), store);
    expect(characters.leaderboard([]).map((c) => [c.name, c.playedMs])).toEqual([["Old", 4000]]);
  });
});

it("ranks by arena rating only who has played its placement matches", () => {
  const of = (name: string, rating: number, wins: number) => ({ name, progress: { ...fakeProgress(), arena: { rating, wins, losses: 0, draws: 0 } }, playedMs: 0 });
  const rows = rank([of("Al", 1100, 5), of("Bo", 1200, 4), of("Cy", 1150, 9), { name: "Di", progress: fakeProgress(), playedMs: 0 }], ARENA_RATING);
  expect(rows).toEqual([{ rank: 1, name: "Cy", value: 1150 }, { rank: 2, name: "Al", value: 1100 }]);
});
