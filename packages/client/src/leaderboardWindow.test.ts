import { describe, it, expect } from "vitest";
import { RANKINGS } from "@prymoris/shared";
import { leaderboardCells, leaderboardHeaders, leaderboardPageText, onlineText, ownPlaceText, rankingGroups, rankingValue } from "./leaderboardWindow";

describe("the leaderboard window", () => {
  it("says whether a character is online", () => {
    expect(onlineText({ rank: 1, name: "Ann", value: 3, online: true })).toBe("Online");
    expect(onlineText({ rank: 2, name: "Bob", value: 2 })).toBe("Not online");
  });

  it("shows rank, name, total level and the best element with its level", () => {
    expect(leaderboardHeaders("totalLevel")).toEqual(["#", "Name", "Total level", "Best element"]);
    expect(leaderboardCells("totalLevel", { rank: 3, name: "Bob", value: 42, best: "air", bestLevel: 12 })).toEqual(["3", "Bob", "42", "Air 12"]);
    expect(ownPlaceText("totalLevel", { rank: 12, name: "Me", value: 40, best: "fire", bestLevel: 9 })).toBe("You: #12, total level 40");
  });

  it("shows other rankings with their number, and play time in hours and minutes", () => {
    expect(leaderboardHeaders("kill:Dragon")).toEqual(["#", "Name", "Dragons"]);
    expect(leaderboardCells("coinsEarned", { rank: 1, name: "Ann", value: 12345 })).toEqual(["1", "Ann", "12,345"]);
    expect(rankingValue("playTime", (2 * 60 + 5) * 60_000 + 59_000)).toBe("2h 5m");
    expect(ownPlaceText("kills", { rank: 3, name: "Me", value: 120 })).toBe("You: #3, 120");
  });

  it("lists every ranking once, in groups", () => {
    const groups = rankingGroups();
    expect(groups.map((g) => g.group)).toEqual(["Overall", "Bosses", "Bounties", "Jobs", "Other"]);
    expect(groups.flatMap((g) => g.rankings.map((r) => r.id))).toEqual(RANKINGS.map((r) => r.id));
  });

  it("counts pages from 1", () => {
    expect(leaderboardPageText(0, 4)).toBe("Page 1 of 4");
  });
});
