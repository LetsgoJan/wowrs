import { describe, it, expect } from "vitest";
import { compareVersions, gameVersion, nextVersion, patchNotesText } from "./patchNotes";

describe("versions", () => {
  it("start at 0.0.1 and go up by 1 in the last number", () => {
    expect(nextVersion(null)).toBe("0.0.1");
    expect(nextVersion("0.0.1")).toBe("0.0.2");
    expect(nextVersion("1.2.9")).toBe("1.2.10");
  });

  it("can be chosen, when it comes after the last one", () => {
    expect(nextVersion("0.0.9", "0.1.0")).toBe("0.1.0");
    expect(() => nextVersion("0.1.0", "0.0.9")).toThrow();
    expect(() => nextVersion("0.1.0", "0.1.0")).toThrow();
    expect(() => nextVersion(null, "v1")).toThrow();
  });

  it("are compared number by number", () => {
    expect(compareVersions("0.0.10", "0.0.9")).toBeGreaterThan(0);
    expect(compareVersions("0.1.0", "1.0.0")).toBeLessThan(0);
  });

  it("of the game is that of the last patch notes", () => {
    expect(gameVersion([])).toBeNull();
    expect(gameVersion([{ version: "0.0.1", date: "", text: "" }, { version: "0.0.2", date: "", text: "" }])).toBe("0.0.2");
  });
});

describe("the text of patch notes", () => {
  it("is a list of the commits, without tests and design, without the part of the game, each once", () => {
    expect(
      patchNotesText([
        "Design: a news board",
        "Shared: the rankings of the leaderboard",
        "Server tests: a death is counted",
        "Client: the leaderboard lists every ranking",
        "Space drinks a health potion",
        "Space drinks a health potion",
        "Patch notes 0.0.1",
        "npm run deploy: patch notes",
        "Hosting: deploy with npm run deploy",
      ]),
    ).toBe("- The rankings of the leaderboard\n- The leaderboard lists every ranking\n- Space drinks a health potion");
  });

  it("says something when nothing is left", () => {
    expect(patchNotesText(["Server tests: x"])).toBe("- Small fixes.");
  });
});
