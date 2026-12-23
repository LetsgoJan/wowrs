import { capitalize } from "./text";
import { PATCH_NOTES } from "./patchNotesData";

/**
 * Patch notes (see News board in docs/DESIGN.md): one per version, made just before every deploy from the commits
 * since the version before. The server puts new ones on the news board; there a developer can change them.
 */

export interface PatchNote {
  /** "0.0.1" */
  version: string;
  /** When it was made: "2026-12-21". */
  date: string;
  text: string;
}

export { PATCH_NOTES };

/** The first version. */
export const FIRST_VERSION = "0.0.1";

const VERSION = /^(\d+)\.(\d+)\.(\d+)$/;

export function isVersion(value: string): boolean {
  return VERSION.test(value);
}

/** Compares two versions: below 0 when `a` comes first. */
export function compareVersions(a: string, b: string): number {
  const [x, y] = [a, b].map((v) => VERSION.exec(v)!.slice(1).map(Number));
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
}

/** The version after `last` (none: FIRST_VERSION): 1 more in the last number, or `chosen`, which must come after it. */
export function nextVersion(last: string | null, chosen?: string): string {
  if (chosen !== undefined) {
    if (!isVersion(chosen)) throw new Error(`"${chosen}" is not a version like 0.0.1.`);
    if (last !== null && compareVersions(chosen, last) <= 0) throw new Error(`${chosen} does not come after ${last}.`);
    return chosen;
  }
  if (last === null) return FIRST_VERSION;
  const [major, minor, patch] = VERSION.exec(last)!.slice(1).map(Number);
  return `${major}.${minor}.${patch + 1}`;
}

/** Commits that only change tests, the design, the patch notes or the deploy are not news for players. */
const NOT_NEWS = /^(server tests|client tests|shared tests|tests|design|docs|patch notes|npm run|hosting)\b/i;
/** The part of the game a commit was in, in front of what it did: "Server: ", "Client: ", "Shared: ". */
const PART = /^(server|client|shared):\s*/i;

/** The text of patch notes, from the subjects of the commits (the oldest first): one line each, as a list. */
export function patchNotesText(subjects: readonly string[]): string {
  const lines = subjects
    .map((s) => s.trim())
    .filter((s) => s && !NOT_NEWS.test(s))
    .map((s) => s.replace(PART, ""))
    .map(capitalize);
  const unique = [...new Set(lines)];
  return unique.length > 0 ? unique.map((l) => `- ${l}`).join("\n") : "- Small fixes.";
}

/** The version of the game: that of the last patch notes, or null before the first. */
export function gameVersion(notes: readonly PatchNote[] = PATCH_NOTES): string | null {
  return notes.length > 0 ? notes[notes.length - 1].version : null;
}

/** The source of patchNotesData.ts with these patch notes. */
export function patchNotesSource(notes: readonly PatchNote[]): string {
  return `import type { PatchNote } from "./patchNotes";

/**
 * The patch notes of every version, the oldest first (see News board in docs/DESIGN.md). Made by \`npm run deploy\`
 * (packages/shared/scripts/deploy.ts) just before every deploy: do not change them here, but on the news board.
 */
export const PATCH_NOTES: readonly PatchNote[] = ${JSON.stringify(notes, null, 2)};
`;
}
