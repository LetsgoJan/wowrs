import { describe, it, expect } from "vitest";
import { LEADERBOARD_PAGE_SIZE, rankCharacters, xpForLevel, type PerElement } from "@wowrs/shared";
import { LEADERBOARD_CACHE_MS, LeaderboardCache, leaderboardReply } from "./leaderboard";
import { Characters } from "./characters";
import { MemoryCharacterStore } from "./characterStore";
import { Game } from "./game";
import { parseProgress } from "./progress";
import { openMap } from "./testBalls";

const fakeProgress = () => ({ ...parseProgress("{}", "fire"), mapId: "town" as const, position: null });

const xp = (levels: Partial<PerElement> = {}): PerElement =>
  Object.fromEntries((["fire", "lava", "earth", "nature", "ice", "water", "steam"] as const).map((e) => [e, xpForLevel(levels[e] ?? 1)])) as PerElement;

describe("the leaderboard", () => {
  it("ranks by total level, then by all XP, then by name, with the best element", () => {
    const rows = rankCharacters([
      { name: "Low", elementXp: xp() },
      { name: "Bea", elementXp: xp({ ice: 10 }) },
      { name: "Ann", elementXp: xp({ fire: 10 }) },
      { name: "More", elementXp: { ...xp({ water: 10 }), steam: xpForLevel(1) + 1 } },
      { name: "Top", elementXp: xp({ lava: 5, earth: 12 }) },
    ]);
    expect(rows.map((r) => [r.rank, r.name, r.totalLevel])).toEqual([
      [1, "Top", 22],
      [2, "More", 16],
      [3, "Ann", 16],
      [4, "Bea", 16],
      [5, "Low", 7],
    ]);
    expect(rows[0]).toMatchObject({ best: "earth", bestLevel: 12 });
    expect(rows[4]).toMatchObject({ best: "fire", bestLevel: 1 });
  });

  it("gives a page, the number of pages and the own row; a page past the end is the last", () => {
    const ranking = rankCharacters(Array.from({ length: 60 }, (_, i) => ({ name: `P${String(i).padStart(2, "0")}`, elementXp: xp({ fire: 1 + i }) })));
    const first = leaderboardReply(ranking, 0, "P00");
    expect(first).toMatchObject({ type: "leaderboard", page: 0, pages: 3, own: { rank: 60, name: "P00" } });
    if (first.type !== "leaderboard") throw new Error();
    expect(first.rows).toHaveLength(LEADERBOARD_PAGE_SIZE);
    expect(first.rows[0].name).toBe("P59");
    const last = leaderboardReply(ranking, 9, undefined);
    expect(last).toMatchObject({ page: 2, own: null });
    if (last.type === "leaderboard") expect(last.rows).toHaveLength(10);
    expect(leaderboardReply([], 0, "x")).toMatchObject({ page: 0, pages: 1, rows: [], own: null });
  });

  it("makes the ranking anew only after a while", () => {
    let made = 0;
    let time = 0;
    const cache = new LeaderboardCache(() => (made++, []), () => time);
    cache.get();
    time = LEADERBOARD_CACHE_MS - 1;
    cache.get();
    expect(made).toBe(1);
    time = LEADERBOARD_CACHE_MS;
    cache.get();
    expect(made).toBe(2);
  });

  it("has every saved character, accounts and guests, with players in the game as they are now; no developers", () => {
    const store = new MemoryCharacterStore();
    store.create("Old", "hash", { ...fakeProgress(), elementXp: xp({ fire: 5 }) });
    store.createGuest("Guest 7", "token", { ...fakeProgress(), elementXp: xp({ ice: 3 }) });
    store.create("Dev", "hash", { ...fakeProgress(), elementXp: xp({ fire: 99 }) });
    store.create("Bob", "hash", { ...fakeProgress(), elementXp: xp() });
    const game = new Game(() => 0.5, { frelyord: openMap(30), town: openMap(20) });
    const characters = new Characters(game, store);
    characters.devAccounts = new Set(["Dev"]);
    game.addPlayer("b", "Bob", { progress: { ...fakeProgress(), elementXp: xp({ water: 20 }) } });
    expect(characters.leaderboard(["b"]).map((r) => [r.name, r.totalLevel])).toEqual([
      ["Bob", 26],
      ["Old", 11],
      ["Guest 7", 9],
    ]);
  });
});
