/**
 * `npm run deploy` (see docs/HOSTING.md): gives the patch notes written in docs/next-patch-notes.md the next
 * version, commits them with a tag, and deploys to Fly. The server puts them on the news board when it starts.
 *
 *   npm run deploy                 the next version: 1 more in the last number (the first is 0.0.1)
 *   npm run deploy -- 0.1.0        this version
 *   npm run deploy -- --no-deploy  only the patch notes, no `flyctl deploy`
 */
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PATCH_NOTES, gameVersion, nextVersion, parsePatchNotes, patchNoteTitle, patchNotesSource, type PatchNote } from "../src/patchNotes";

/** Where the first patch notes start: the last commit that was deployed before there were patch notes. */
const START_TAG = "patch-notes-start";
const DATA_FILE = fileURLToPath(new URL("../src/patchNotesData.ts", import.meta.url));
/** The patch notes of the next version, written by hand; gone after the deploy. */
const NEXT_FILE = fileURLToPath(new URL("../../../docs/next-patch-notes.md", import.meta.url));

const git = (...args: string[]): string => execFileSync("git", args, { encoding: "utf8" }).trim();
const tagOf = (version: string) => `v${version}`;

function fail(text: string): never {
  console.error(`\n${text}\n`);
  process.exit(1);
}

const args = process.argv.slice(2);
const deploy = !args.includes("--no-deploy");
const chosen = args.find((a) => !a.startsWith("--"));

// Fly uploads the files as they are on disk: what is not committed would go along without being in the notes.
const changed = git("status", "--porcelain", "--untracked-files=no");
if (changed) fail(`Commit or stash these changes first, so that the patch notes tell what is deployed:\n${changed}`);

const last = gameVersion();
let version: string;
try {
  version = nextVersion(last, chosen);
} catch (err) {
  fail(String((err as Error).message));
}
if (git("tag", "--list", tagOf(version))) fail(`The tag ${tagOf(version)} exists already.`);
const since = last === null ? START_TAG : tagOf(last);
if (!git("tag", "--list", since)) fail(`The tag ${since} is missing: the patch notes need to know where the version before ended.`);

const commitsSince = (from: string) => git("log", "--reverse", "--no-merges", "--format=- %s", `${from}..HEAD`);
if (!existsSync(NEXT_FILE) || !git("ls-files", NEXT_FILE)) {
  fail(`Write the patch notes in docs/next-patch-notes.md and commit them first (see docs/HOSTING.md). The commits since ${since}:\n${commitsSince(since)}`);
}
let written: ReturnType<typeof parsePatchNotes>;
try {
  written = parsePatchNotes(readFileSync(NEXT_FILE, "utf8"));
} catch (err) {
  fail(`docs/next-patch-notes.md: ${(err as Error).message}`);
}
const note: PatchNote = { version, date: new Date().toISOString().slice(0, 10), ...written };
console.log(`${patchNoteTitle(note)}\n\n${note.text}\n`);
const later = commitsSince(git("log", "-1", "--format=%H", "--", NEXT_FILE));
if (later) console.log(`Commits after the patch notes were written, maybe not in them:\n${later}\n`);

writeFileSync(DATA_FILE, patchNotesSource([...PATCH_NOTES, note]));
rmSync(NEXT_FILE);
git("add", DATA_FILE, NEXT_FILE);
git("commit", "--quiet", "-m", `Patch notes ${version}`);
git("tag", tagOf(version));
console.log(`Committed and tagged ${tagOf(version)}. A developer can change the notes on the news board.`);

if (deploy) {
  const result = spawnSync("flyctl", ["deploy"], { stdio: "inherit", shell: process.platform === "win32" });
  if (result.status !== 0) fail(`flyctl deploy failed. The patch notes ${version} are committed: run \`flyctl deploy\` again, not \`npm run deploy\`.`);
}
