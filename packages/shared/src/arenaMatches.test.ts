import { describe, expect, it } from "vitest";
import { ARENA_MAX_STAKE, DEFAULT_ARENA_SETTINGS, PLACEMENT_K, START_RATING, afterMatch, arenaDoorHint, expectedScore, leagueOf, newArenaRecord, parseArenaRecord, parseArenaSettings, type ArenaRecord } from "./arenaMatches";
import { parseClientMessage } from "./protocol";

const placed = (rating: number): ArenaRecord => ({ rating, wins: 5, losses: 0, draws: 0 });

describe("the arena settings", () => {
  it("keep a stake only in a duel, and are always balanced in a ranked match", () => {
    expect(parseArenaSettings({ mode: "duel", levels: "own", stake: 50 })).toEqual({ mode: "duel", levels: "own", stake: 50 });
    expect(parseArenaSettings({ mode: "ranked", levels: "own", stake: 50 })).toEqual({ mode: "ranked", levels: "balanced", stake: 0 });
    expect(parseArenaSettings({ mode: "freeForAll", levels: "balanced", stake: 50 })).toEqual({ mode: "freeForAll", levels: "balanced", stake: 0 });
  });

  it("are refused when they are not right", () => {
    for (const stake of [-1, 1.5, ARENA_MAX_STAKE + 1, "5", null, NaN]) expect(parseArenaSettings({ mode: "duel", levels: "own", stake })).toBeNull();
    expect(parseArenaSettings({ mode: "team", levels: "own", stake: 0 })).toBeNull();
    expect(parseArenaSettings(null)).toBeNull();
    expect(parseClientMessage(JSON.stringify({ type: "arenaSet", settings: { mode: "duel" } }))).toBeNull();
  });

  it("show at the door", () => {
    expect(arenaDoorHint(DEFAULT_ARENA_SETTINGS)).toBe("Press {action} to enter the arena");
    expect(arenaDoorHint({ mode: "duel", levels: "balanced", stake: 1500 })).toBe("Press {action} to enter a duel (stake 1,500 coins, balanced levels)");
    expect(arenaDoorHint({ mode: "ranked", levels: "balanced", stake: 0 })).toBe("Press {action} to enter a ranked match");
  });
});

describe("the arena rating", () => {
  it("expects as much from equal players, and 10 times as much from one 400 higher", () => {
    expect(expectedScore(1000, 1000)).toBe(0.5);
    expect(expectedScore(1400, 1000) / expectedScore(1000, 1400)).toBeCloseTo(10);
  });

  it("changes more in the placement matches", () => {
    expect(afterMatch(newArenaRecord(), START_RATING, 1)).toEqual({ rating: START_RATING + PLACEMENT_K / 2, wins: 1, losses: 0, draws: 0 });
    expect(afterMatch(placed(1000), 1000, 1).rating).toBe(1016);
    expect(afterMatch(placed(1000), 1000, 0)).toEqual({ rating: 984, wins: 5, losses: 1, draws: 0 });
  });

  it("gives more for a stronger opponent; a draw is half a point", () => {
    expect(afterMatch(placed(1000), 1400, 1).rating).toBe(1029);
    expect(afterMatch(placed(1400), 1000, 1).rating).toBe(1403);
    expect(afterMatch(placed(1000), 1000, 0.5).rating).toBe(1000);
    expect(afterMatch(placed(1000), 1400, 0.5).rating).toBe(1013);
  });

  it("always gives and costs something, and does not go below 0", () => {
    expect(afterMatch(placed(3000), 1000, 1).rating).toBe(3001);
    expect(afterMatch(placed(1000), 3000, 0).rating).toBe(999);
    expect(afterMatch(placed(0), 0, 0).rating).toBe(0);
  });

  it("gives a league after the placement matches", () => {
    expect(leagueOf({ ...placed(1000), wins: 4 })).toBeNull();
    expect([0, 899, 900, 1050, 1200, 1400, 1600, 2500].map((r) => leagueOf(placed(r))!.name)).toEqual(["Bronze", "Bronze", "Silver", "Gold", "Platinum", "Diamond", "Master", "Master"]);
  });

  it("is read back only when it is right", () => {
    expect(parseArenaRecord(placed(1200))).toEqual(placed(1200));
    for (const raw of [undefined, null, {}, { ...placed(1200), wins: -1 }, { ...placed(1200), rating: "9" }]) expect(parseArenaRecord(raw)).toBeUndefined();
  });
});
