import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";
import { PATCH_NOTES, compareVersions, isVersion, patchNotesSource } from "@prymoris/shared";

describe("the patch notes in the code", () => {
  it("are written the way the deploy writes them, the oldest version first", () => {
    const file = readFileSync(new URL("../../shared/src/patchNotesData.ts", import.meta.url), "utf8").replace(/\r\n/g, "\n");
    expect(file).toBe(patchNotesSource(PATCH_NOTES));
    for (const note of PATCH_NOTES) expect(isVersion(note.version)).toBe(true);
    for (let i = 1; i < PATCH_NOTES.length; i++) expect(compareVersions(PATCH_NOTES[i].version, PATCH_NOTES[i - 1].version)).toBeGreaterThan(0);
  });
});
