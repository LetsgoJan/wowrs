import { describe, it, expect } from "vitest";
import { leaderboardCells, leaderboardPageText } from "./leaderboardWindow";

describe("the leaderboard window", () => {
  it("shows rank, name, total level and the best element with its level", () => {
    expect(leaderboardCells({ rank: 3, name: "Bob", totalLevel: 42, best: "steam", bestLevel: 12 })).toEqual(["3", "Bob", "42", "Steam 12"]);
  });

  it("counts pages from 1", () => {
    expect(leaderboardPageText(0, 4)).toBe("Page 1 of 4");
  });
});
