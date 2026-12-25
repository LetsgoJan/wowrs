import { describe, it, expect } from "vitest";
import { PATCH_TITLE_MAX, compareVersions, gameVersion, nextVersion, parsePatchNotes, patchNoteTitle } from "./patchNotes";
import { BOARD_TITLE_MAX, NEWS_TEXT_MAX } from "./board";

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

describe("written patch notes", () => {
  it("have a title on the first line and the text below it, with its groups", () => {
    expect(parsePatchNotes("# Play on your phone\r\n\r\nControls\r\n- Two thumbs\r\n\r\nOther\r\n- A bag\r\n")).toEqual({
      title: "Play on your phone",
      text: "Controls\n- Two thumbs\n\nOther\n- A bag",
    });
  });

  it("are refused without a title or a text, or when one is too long", () => {
    expect(() => parsePatchNotes("")).toThrow("title");
    expect(() => parsePatchNotes("- Two thumbs")).toThrow("title");
    expect(() => parsePatchNotes("# Title\n\n")).toThrow("no text");
    expect(() => parsePatchNotes(`# ${"x".repeat(PATCH_TITLE_MAX + 1)}\n- Two thumbs`)).toThrow("title is longer");
    expect(() => parsePatchNotes(`# Title\n${"x".repeat(NEWS_TEXT_MAX + 1)}`)).toThrow("text is longer");
  });

  it("have the version in front of their title on the news board, where the longest still fits", () => {
    expect(patchNoteTitle({ version: "0.0.27", date: "", title: "Play on your phone", text: "" })).toBe("Patch 0.0.27: Play on your phone");
    expect(patchNoteTitle({ version: "0.0.1", date: "", text: "" })).toBe("Patch 0.0.1");
    expect(patchNoteTitle({ version: "100.100.100", date: "", title: "x".repeat(PATCH_TITLE_MAX), text: "" }).length).toBeLessThanOrEqual(BOARD_TITLE_MAX);
  });
});
