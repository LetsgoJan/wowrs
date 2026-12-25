import { NEWS_TEXT_MAX } from "./board";
import { PATCH_NOTES } from "./patchNotesData";

/**
 * Patch notes (see News board in docs/DESIGN.md): one per version, written for players in
 * docs/next-patch-notes.md and given a version by every deploy. The server puts new ones on the news board; there a developer can change them.
 */

export interface PatchNote {
  /** "0.0.1" */
  version: string;
  /** When it was made: "2026-12-21". */
  date: string;
  /** What the update is about: "Play on your phone". The first versions have none. */
  title?: string;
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

/** The longest title: with the version in front of it, it still fits on the news board. */
export const PATCH_TITLE_MAX = 60;

/** The title of patch notes on the news board: "Patch 0.0.27: Play on your phone". */
export function patchNoteTitle(note: PatchNote): string {
  return note.title ? `Patch ${note.version}: ${note.title}` : `Patch ${note.version}`;
}

/** Reads the written patch notes: "# Title" on the first line, the text below it. Throws when something is missing. */
export function parsePatchNotes(source: string): { title: string; text: string } {
  const [first, ...rest] = source.replace(/\r\n?/g, "\n").trim().split("\n");
  const title = /^# +(.+)$/.exec(first)?.[1].trim();
  if (!title) throw new Error('The first line must be the title: "# Play on your phone".');
  if (title.length > PATCH_TITLE_MAX) throw new Error(`The title is longer than ${PATCH_TITLE_MAX} characters.`);
  const text = rest.join("\n").trim();
  if (!text) throw new Error("There is no text below the title.");
  if (text.length > NEWS_TEXT_MAX) throw new Error(`The text is longer than ${NEWS_TEXT_MAX} characters.`);
  return { title, text };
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
