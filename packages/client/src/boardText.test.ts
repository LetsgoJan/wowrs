import { describe, it, expect } from "vitest";
import { ageText, boardTitle, canPost, commentsText, emptyText, implementedText, listName, roleText, scoreText, voteAfterClick } from "./boardText";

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

  it("tell when a post was implemented", () => {
    expect([implementedText(0), implementedText(3 * HOUR)]).toEqual(["Implemented just now", "Implemented 3 hours ago"]);
  });

  it("count comments", () => {
    expect([0, 1, 2].map(commentsText)).toEqual(["0 comments", "1 comment", "2 comments"]);
  });

  it("tell for how much a vote counts, or what a guest must do first", () => {
    expect(roleText("player", 42, "dev")).toContain("42");
    expect(roleText("player", 42, "implemented")).toBe("In the game now: you can only comment.");
    expect(roleText("guest", 42, "community")).toBe("Save your progress to vote and write.");
  });
});

describe("what a player can do on the dev board", () => {
  it("a click on an arrow votes, and a click on the same arrow takes it back", () => {
    expect([voteAfterClick(0, 1), voteAfterClick(1, 1), voteAfterClick(-1, 1), voteAfterClick(-1, -1)]).toEqual([1, 0, 1, 0]);
  });

  it("players post under community only, developers everywhere, guests nowhere; nobody under implemented", () => {
    expect([canPost("player", "community"), canPost("player", "dev"), canPost("dev", "dev"), canPost("guest", "community"), canPost("dev", "implemented")]).toEqual([true, false, true, false, false]);
  });
});

describe("the texts of the news board", () => {
  it("only developers post announcements, and nobody posts patch notes", () => {
    expect([canPost("dev", "announcements"), canPost("player", "announcements"), canPost("dev", "patchNotes")]).toEqual([true, false, false]);
  });

  it("say nothing about votes, but what a guest must do to comment", () => {
    expect(roleText("player", 42, "announcements")).toBe("");
    expect(roleText("guest", 42, "patchNotes")).toBe("Save your progress to comment.");
    expect(emptyText("patchNotes")).toContain("next update");
  });
});

describe("the texts of a boss board", () => {
  it("name the boss, but not what comes out of the Bone Pit", () => {
    expect([boardTitle("hermit"), boardTitle("bones"), boardTitle("dev")]).toEqual(["The Tide Hermit: feedback", "The Bone Pit: feedback", "Dev board"]);
    expect([listName("boss:hour"), listName("implemented:hour")]).toEqual(["Feedback", "Implemented"]);
  });

  it("everybody with an account posts, but nobody under implemented", () => {
    expect([canPost("player", "boss:wire"), canPost("dev", "boss:wire"), canPost("guest", "boss:wire"), canPost("player", "implemented:wire")]).toEqual([true, true, false, false]);
    expect(emptyText("implemented:wire")).toBe("Nothing is implemented yet.");
    expect(roleText("player", 42, "boss:wire")).toContain("42");
  });
});
