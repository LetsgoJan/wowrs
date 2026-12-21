/**
 * `npm run deploy` (see docs/HOSTING.md): makes the patch notes of the next version from the commits since the
 * version before, commits them with a tag, and deploys to Fly. The server puts them on the news board when it starts.
 *
 *   npm run deploy                 the next version: 1 more in the last number (the first is 0.0.1)
 *   npm run deploy -- 0.1.0        this version
 *   npm run deploy -- --no-deploy  only the patch notes, no `fly deploy`
 */
import { execFileSync, spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PATCH_NOTES, gameVersion, nextVersion, patchNotesSource, patchNotesText, type PatchNote } from "../src/patchNotes";

/** Where the first patch notes start: the last commit that was deployed before there were patch notes. */
const START_TAG = "patch-notes-start";
const DATA_FILE = fileURLToPath(new URL("../src/patchNotesData.ts", import.meta.url));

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

const subjects = git("log", "--reverse", "--no-merges", "--format=%s", `${since}..HEAD`).split("\n").filter(Boolean);
const note: PatchNote = { version, date: new Date().toISOString().slice(0, 10), text: patchNotesText(subjects) };
console.log(`Patch notes ${version} (${subjects.length} commits since ${since}):\n${note.text}\n`);

writeFileSync(DATA_FILE, patchNotesSource([...PATCH_NOTES, note]));
git("add", DATA_FILE);
git("commit", "--quiet", "-m", `Patch notes ${version}`);
git("tag", tagOf(version));
console.log(`Committed and tagged ${tagOf(version)}. A developer can change the notes on the news board.`);

if (deploy) {
  const result = spawnSync("fly", ["deploy"], { stdio: "inherit", shell: process.platform === "win32" });
  if (result.status !== 0) fail(`fly deploy failed. The patch notes ${version} are committed: run \`fly deploy\` again, not \`npm run deploy\`.`);
}
