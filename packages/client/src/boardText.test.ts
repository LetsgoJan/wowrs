import { describe, it, expect } from "vitest";
import { ageText, canPost, commentsText, roleText, scoreText, voteAfterClick } from "./boardText";

const HOUR = 3_600_000;

describe("the texts of the dev board", () => {
  it("tell how long ago something was written, in the biggest unit", () => {
    expect([0, 59_999, 60_000, 2.9 * HOUR, 24 * HOUR, 65 * 24 * HOUR, 800 * 24 * HOUR].map(ageText)).toEqual([
      "just now",
      "just now",
      "1 minute ago",
      "2 hours ago",
      "1 day ago",
      "2 months ago",
      "2 years ago",
    ]);
  });

  it("keep big scores short", () => {
    expect([0, -7, 999, 1000, 12_345, -1050].map(scoreText)).toEqual(["0", "-7", "999", "1k", "12.3k", "-1k"]);
  });

  it("count comments", () => {
    expect([0, 1, 2].map(commentsText)).toEqual(["0 comments", "1 comment", "2 comments"]);
  });

  it("tell for how much a vote counts, or what a guest must do first", () => {
    expect(roleText("player", 42)).toContain("42");
    expect(roleText("guest", 42)).toBe("Save your progress to vote and write.");
  });
});

describe("what a player can do on the dev board", () => {
  it("a click on an arrow votes, and a click on the same arrow takes it back", () => {
    expect([voteAfterClick(0, 1), voteAfterClick(1, 1), voteAfterClick(-1, 1), voteAfterClick(-1, -1)]).toEqual([1, 0, 1, 0]);
  });

  it("players post under community only, developers everywhere, guests nowhere", () => {
    expect([canPost("player", "community"), canPost("player", "dev"), canPost("dev", "dev"), canPost("guest", "community")]).toEqual([true, false, true, false]);
  });
});
