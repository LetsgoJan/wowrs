import { describe, expect, it } from "vitest";
import { ARENA_BOARD_PLACE, ARENA_BOARD_RANGE, ARENA_MAX_STAKE, type ArenaMatch } from "@prymoris/shared";
import { durationText, fighterText, insideText, matchKindText, nearArenaBoard, readStake, recordText } from "./arenaText";

const match: ArenaMatch = { mode: "duel", levels: "own", stake: 0, fighters: [{ name: "Al" }, { name: "Bo" }], winner: 0, durationMs: 0, endedAt: 0 };

describe("the texts of the arena board", () => {
  it("how long a fight took", () => {
    expect([0, 999, 42_500, 725_000, 3_723_000].map(durationText)).toEqual(["0:00", "0:00", "0:42", "12:05", "1:02:03"]);
  });

  it("the own rating: a league only after the placement matches", () => {
    expect(recordText({ rating: 1030, wins: 1, losses: 0, draws: 0 })).toEqual({ title: "Rating 1030", line: "1 won, 0 lost. Placement match 2 of 5: after those you get a league." });
    expect(recordText({ rating: 1100, wins: 4, losses: 2, draws: 1 })).toEqual({ title: "Gold, 1100", line: "4 won, 2 lost, 1 drawn" });
    expect(recordText(null).title).toBe("No arena rating");
  });

  it("the matches", () => {
    expect(matchKindText(match)).toBe("Duel");
    expect(matchKindText({ ...match, levels: "balanced", stake: 1500 })).toBe("Duel, balanced, 1,500 coins");
    expect(matchKindText({ ...match, mode: "ranked", levels: "balanced" })).toBe("Ranked");
    expect([fighterText({ name: "Al" }), fighterText({ name: "Al", rating: 1030, change: 30 }), fighterText({ name: "Bo", rating: 970, change: -30 })]).toEqual(["Al", "Al 1030 (+30)", "Bo 970 (-30)"]);
  });

  it("who is inside", () => {
    expect(insideText([])).toContain("empty");
    expect(insideText(["Al", "Bo"])).toContain("Al, Bo");
  });

  it("a stake is a whole number of coins", () => {
    expect(["0", " 250 ", `${ARENA_MAX_STAKE}`].map(readStake)).toEqual([0, 250, ARENA_MAX_STAKE]);
    expect(["", "-1", "1.5", "1e3", "abc", `${ARENA_MAX_STAKE + 1}`].map(readStake)).toEqual([null, null, null, null, null, null]);
  });

  it("only near the board", () => {
    const { x, y } = ARENA_BOARD_PLACE;
    expect(nearArenaBoard("barracks", { x: x + ARENA_BOARD_RANGE, y })).toBe(true);
    expect(nearArenaBoard("barracks", { x: x + ARENA_BOARD_RANGE + 1, y })).toBe(false);
    expect(nearArenaBoard("town", { x, y })).toBe(false);
  });
});
